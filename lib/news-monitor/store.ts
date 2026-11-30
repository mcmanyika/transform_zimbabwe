import { createHash } from 'crypto'
import { getAdminDb } from '@/lib/firebase/admin'
import type {
  IssueCase,
  IssueCaseSourceLink,
  IssueCaseStatus,
  IssueCaseUpdate,
  NewsMonitorArticle,
  NewsMonitorDraft,
  NewsMonitorDraftStatus,
  NewsMonitorRun,
  NewsMonitorSource,
  RaiseIssueSubmission,
} from '@/types'
import { SEED_NEWS_SOURCES } from './constants'

function omitUndefined<T extends Record<string, unknown>>(data: T): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(data)) {
    if (value !== undefined) out[key] = value
  }
  return out
}

export function articleIdFromCanonicalUrl(canonicalUrl: string): string {
  return createHash('sha256').update(canonicalUrl).digest('hex').slice(0, 32)
}

export function caseSourceLinkId(caseId: string, articleId: string): string {
  return createHash('sha256').update(`${caseId}:${articleId}`).digest('hex').slice(0, 32)
}

function mapSource(id: string, data: Record<string, any>): NewsMonitorSource {
  return {
    id,
    publisherName: data.publisherName,
    homepageUrl: data.homepageUrl,
    feedOrSectionUrl: data.feedOrSectionUrl,
    ingestionMethod: data.ingestionMethod,
    enabled: Boolean(data.enabled),
    notes: data.notes,
    lastSuccessfulCheckAt: data.lastSuccessfulCheckAt || null,
    lastError: data.lastError || null,
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
  }
}

export async function listNewsMonitorSources(): Promise<NewsMonitorSource[]> {
  const snap = await getAdminDb().collection('newsMonitorSources').orderBy('publisherName', 'asc').get()
  return snap.docs.map((doc: any) => mapSource(doc.id, doc.data()))
}

export async function upsertNewsMonitorSource(
  sourceId: string,
  data: Partial<NewsMonitorSource> & { publisherName: string; homepageUrl: string; feedOrSectionUrl: string }
): Promise<void> {
  const db = getAdminDb()
  const ref = db.collection('newsMonitorSources').doc(sourceId)
  const existing = await ref.get()
  const now = new Date()
  await ref.set(
    omitUndefined({
      id: sourceId,
      ...data,
      updatedAt: now,
      createdAt: existing.exists ? existing.data()?.createdAt || now : now,
    }),
    { merge: true }
  )
}

export async function seedNewsMonitorSources(): Promise<{ created: number; skipped: number }> {
  let created = 0
  let skipped = 0
  const db = getAdminDb()
  for (const seed of SEED_NEWS_SOURCES) {
    const ref = db.collection('newsMonitorSources').doc(seed.id)
    const existing = await ref.get()
    if (existing.exists) {
      skipped += 1
      continue
    }
    const now = new Date()
    await ref.set({
      id: seed.id,
      publisherName: seed.publisherName,
      homepageUrl: seed.homepageUrl,
      feedOrSectionUrl: seed.feedOrSectionUrl,
      ingestionMethod: seed.ingestionMethod,
      enabled: false,
      notes: seed.notes || null,
      lastSuccessfulCheckAt: null,
      lastError: null,
      createdAt: now,
      updatedAt: now,
    })
    created += 1
  }
  return { created, skipped }
}

export async function getArticleByCanonicalUrl(canonicalUrl: string): Promise<NewsMonitorArticle | null> {
  const id = articleIdFromCanonicalUrl(canonicalUrl)
  const snap = await getAdminDb().collection('newsMonitorArticles').doc(id).get()
  if (!snap.exists) return null
  return { id: snap.id, ...snap.data() } as NewsMonitorArticle
}

export async function createArticleIfAbsent(input: {
  sourceId: string
  publisherName: string
  canonicalUrl: string
  title: string
  summary: string
  publishedAt?: Date | null
  originalPublisher?: string
  originalArticleUrl?: string
}): Promise<{ article: NewsMonitorArticle; created: boolean }> {
  const db = getAdminDb()
  const id = articleIdFromCanonicalUrl(input.canonicalUrl)
  const ref = db.collection('newsMonitorArticles').doc(id)
  const existing = await ref.get()
  if (existing.exists) {
    return { article: { id, ...existing.data() } as NewsMonitorArticle, created: false }
  }
  const now = new Date()
  const article: NewsMonitorArticle = {
    id,
    sourceId: input.sourceId,
    publisherName: input.publisherName,
    canonicalUrl: input.canonicalUrl,
    originalPublisher: input.originalPublisher,
    originalArticleUrl: input.originalArticleUrl,
    title: input.title,
    summary: input.summary,
    publishedAt: input.publishedAt || null,
    retrievedAt: now,
    createdAt: now,
  }
  await ref.set(omitUndefined(article as unknown as Record<string, unknown>))
  return { article, created: true }
}

export async function createDraft(
  draft: Omit<NewsMonitorDraft, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<{ id: string; created: boolean }> {
  const db = getAdminDb()
  const ref = draft.id
    ? db.collection('newsMonitorDrafts').doc(draft.id)
    : db.collection('newsMonitorDrafts').doc()
  const existing = await ref.get()
  if (existing.exists) return { id: ref.id, created: false }
  const now = new Date()
  await ref.set(
    omitUndefined({
      ...draft,
      id: ref.id,
      createdAt: now,
      updatedAt: now,
    } as unknown as Record<string, unknown>)
  )
  return { id: ref.id, created: true }
}

export async function listDrafts(filters?: {
  status?: NewsMonitorDraftStatus
  sourceId?: string
  category?: string
  location?: string
}): Promise<NewsMonitorDraft[]> {
  const snap = await getAdminDb().collection('newsMonitorDrafts').orderBy('createdAt', 'desc').limit(200).get()
  let drafts: NewsMonitorDraft[] = snap.docs.map(
    (doc: any) => ({ id: doc.id, ...doc.data() }) as NewsMonitorDraft
  )
  if (filters?.status) drafts = drafts.filter((d: NewsMonitorDraft) => d.reviewStatus === filters.status)
  if (filters?.sourceId) drafts = drafts.filter((d: NewsMonitorDraft) => d.sourceId === filters.sourceId)
  if (filters?.category) drafts = drafts.filter((d: NewsMonitorDraft) => d.category === filters.category)
  if (filters?.location) {
    const q = filters.location.toLowerCase()
    drafts = drafts.filter(
      (d: NewsMonitorDraft) =>
        (d.locality || '').toLowerCase().includes(q) ||
        (d.district || '').toLowerCase().includes(q) ||
        (d.province || '').toLowerCase().includes(q)
    )
  }
  return drafts
}

export async function getDraft(draftId: string): Promise<NewsMonitorDraft | null> {
  const snap = await getAdminDb().collection('newsMonitorDrafts').doc(draftId).get()
  if (!snap.exists) return null
  return { id: snap.id, ...snap.data() } as NewsMonitorDraft
}

export async function updateDraft(
  draftId: string,
  data: Partial<NewsMonitorDraft>
): Promise<void> {
  await getAdminDb()
    .collection('newsMonitorDrafts')
    .doc(draftId)
    .set(omitUndefined({ ...data, updatedAt: new Date() } as Record<string, unknown>), { merge: true })
}

export async function listOpenCases(): Promise<IssueCase[]> {
  const snap = await getAdminDb().collection('issueCases').orderBy('updatedAt', 'desc').limit(300).get()
  return snap.docs.map((doc: any) => ({ id: doc.id, ...doc.data() }) as IssueCase)
}

export async function getCase(caseId: string): Promise<IssueCase | null> {
  const snap = await getAdminDb().collection('issueCases').doc(caseId).get()
  if (!snap.exists) return null
  return { id: snap.id, ...snap.data() } as IssueCase
}

export async function listRaiseIssueSubmissions(): Promise<RaiseIssueSubmission[]> {
  const snap = await getAdminDb().collection('raiseIssueSubmissions').orderBy('createdAt', 'desc').limit(200).get()
  return snap.docs.map((doc: any) => ({ id: doc.id, ...doc.data() }) as RaiseIssueSubmission)
}

export async function createIssueCase(input: {
  title: string
  summary: string
  category: IssueCase['category']
  locality?: string | null
  district?: string | null
  province?: string | null
  incidentDate?: string | null
  responsibleAuthority?: string | null
  origin: IssueCase['origin']
  sourceArticleIds?: string[]
  draftIds?: string[]
  createdBy?: string | null
}): Promise<string> {
  const db = getAdminDb()
  const ref = db.collection('issueCases').doc()
  const now = new Date()
  const payload: IssueCase = {
    id: ref.id,
    title: input.title,
    summary: input.summary,
    category: input.category,
    locality: input.locality || null,
    district: input.district || null,
    province: input.province || null,
    incidentDate: input.incidentDate || null,
    status: 'open',
    origin: input.origin,
    responsibleAuthority: input.responsibleAuthority || null,
    authorityContacted: null,
    authorityContactDate: null,
    authorityReference: null,
    authorityResponse: null,
    nextFollowUpAt: null,
    sourceArticleIds: input.sourceArticleIds || [],
    draftIds: input.draftIds || [],
    createdBy: input.createdBy || null,
    createdAt: now,
    updatedAt: now,
  }
  await ref.set(omitUndefined(payload as unknown as Record<string, unknown>))
  return ref.id
}

export async function updateIssueCase(caseId: string, data: Partial<IssueCase>): Promise<void> {
  await getAdminDb()
    .collection('issueCases')
    .doc(caseId)
    .set(omitUndefined({ ...data, updatedAt: new Date() } as Record<string, unknown>), { merge: true })
}

/**
 * Idempotent attach: same caseId+articleId always yields the same link doc.
 */
export async function attachArticleToCase(input: {
  caseId: string
  articleId: string
  draftId?: string | null
  canonicalUrl: string
  publisherName: string
  attachedBy: string
}): Promise<{ linkId: string; created: boolean }> {
  const db = getAdminDb()
  const linkId = caseSourceLinkId(input.caseId, input.articleId)
  const linkRef = db.collection('issueCaseSources').doc(linkId)
  const caseRef = db.collection('issueCases').doc(input.caseId)

  return db.runTransaction(async (tx: any) => {
    const [linkSnap, caseSnap] = await Promise.all([tx.get(linkRef), tx.get(caseRef)])
    if (!caseSnap.exists) throw new Error('Case not found')

    if (linkSnap.exists) {
      return { linkId, created: false }
    }

    const now = new Date()
    const link: IssueCaseSourceLink = {
      id: linkId,
      caseId: input.caseId,
      articleId: input.articleId,
      draftId: input.draftId || null,
      canonicalUrl: input.canonicalUrl,
      publisherName: input.publisherName,
      attachedBy: input.attachedBy,
      createdAt: now,
    }
    tx.set(linkRef, omitUndefined(link as unknown as Record<string, unknown>))

    const caseData = caseSnap.data() || {}
    const sourceArticleIds: string[] = Array.from(
      new Set([...(caseData.sourceArticleIds || []), input.articleId])
    )
    const draftIds: string[] = input.draftId
      ? Array.from(new Set([...(caseData.draftIds || []), input.draftId]))
      : caseData.draftIds || []

    tx.set(
      caseRef,
      { sourceArticleIds, draftIds, updatedAt: now },
      { merge: true }
    )

    return { linkId, created: true }
  })
}

export async function createCaseUpdate(input: {
  caseId: string
  body: string
  isPublished: boolean
  createdBy: string
}): Promise<string> {
  const db = getAdminDb()
  const ref = db.collection('issueCaseUpdates').doc()
  const now = new Date()
  const payload: IssueCaseUpdate = {
    id: ref.id,
    caseId: input.caseId,
    body: input.body,
    isPublished: input.isPublished,
    publishedAt: input.isPublished ? now : null,
    createdBy: input.createdBy,
    createdAt: now,
    updatedAt: now,
  }
  await ref.set(omitUndefined(payload as unknown as Record<string, unknown>))
  return ref.id
}

function toMillis(value: unknown): number {
  if (!value) return 0
  if (typeof (value as any).toDate === 'function') return (value as any).toDate().getTime()
  const t = new Date(value as any).getTime()
  return Number.isNaN(t) ? 0 : t
}

export async function listCaseUpdates(caseId: string): Promise<IssueCaseUpdate[]> {
  const snap = await getAdminDb().collection('issueCaseUpdates').where('caseId', '==', caseId).get()
  const updates: IssueCaseUpdate[] = snap.docs.map(
    (doc: any) => ({ id: doc.id, ...doc.data() }) as IssueCaseUpdate
  )
  return updates.sort(
    (a: IssueCaseUpdate, b: IssueCaseUpdate) => toMillis(b.createdAt) - toMillis(a.createdAt)
  )
}

export async function listPublishedCaseUpdates(limit = 50): Promise<IssueCaseUpdate[]> {
  const snap = await getAdminDb().collection('issueCaseUpdates').where('isPublished', '==', true).get()
  const updates: IssueCaseUpdate[] = snap.docs.map(
    (doc: any) => ({ id: doc.id, ...doc.data() }) as IssueCaseUpdate
  )
  return updates
    .sort(
      (a: IssueCaseUpdate, b: IssueCaseUpdate) => toMillis(b.publishedAt) - toMillis(a.publishedAt)
    )
    .slice(0, limit)
}

export async function createRun(run: Omit<NewsMonitorRun, 'id'> & { id?: string }): Promise<string> {
  const db = getAdminDb()
  const ref = run.id ? db.collection('newsMonitorRuns').doc(run.id) : db.collection('newsMonitorRuns').doc()
  await ref.set(omitUndefined({ ...run, id: ref.id } as unknown as Record<string, unknown>))
  return ref.id
}

export async function updateRun(runId: string, data: Partial<NewsMonitorRun>): Promise<void> {
  await getAdminDb()
    .collection('newsMonitorRuns')
    .doc(runId)
    .set(omitUndefined(data as unknown as Record<string, unknown>), { merge: true })
}

export async function listRuns(limit = 30): Promise<NewsMonitorRun[]> {
  const snap = await getAdminDb().collection('newsMonitorRuns').orderBy('startedAt', 'desc').limit(limit).get()
  return snap.docs.map((doc: any) => ({ id: doc.id, ...doc.data() }) as NewsMonitorRun)
}

export async function markSourceCheck(
  sourceId: string,
  result: { ok: boolean; error?: string }
): Promise<void> {
  const now = new Date()
  await getAdminDb()
    .collection('newsMonitorSources')
    .doc(sourceId)
    .set(
      omitUndefined({
        lastSuccessfulCheckAt: result.ok ? now : undefined,
        lastError: result.ok ? null : result.error || 'Unknown error',
        updatedAt: now,
      }),
      { merge: true }
    )
}

export async function createRaiseIssueSubmission(
  data: Omit<RaiseIssueSubmission, 'id' | 'createdAt' | 'updatedAt' | 'status'>
): Promise<string> {
  const db = getAdminDb()
  const ref = db.collection('raiseIssueSubmissions').doc()
  const now = new Date()
  await ref.set(
    omitUndefined({
      ...data,
      id: ref.id,
      status: 'new',
      createdAt: now,
      updatedAt: now,
    } as unknown as Record<string, unknown>)
  )
  return ref.id
}

export type { IssueCaseStatus }
