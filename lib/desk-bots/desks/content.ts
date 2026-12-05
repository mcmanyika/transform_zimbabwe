import { getAdminDb } from '@/lib/firebase/admin'
import { generateArticleDraft } from '@/lib/article-ai'
import type { OpsDesk, OpsDraftResult } from '../types'
import type { OpsQueueItem } from '@/types'
import type { NewsCategory } from '@/types'
import { ageDays, isOlderThanDays, stripHtml, truncate } from '../utils'
import { getActiveSnoozeKeys, notifyAndLogReminder, snoozeId } from '../store'
import { FieldValue } from 'firebase-admin/firestore'

const DESK = 'content' as const
const STALE_DRAFT_DAYS = 7

async function listTriage(): Promise<OpsQueueItem[]> {
  const snoozed = await getActiveSnoozeKeys()
  const news = await getAdminDb().collection('news').where('isPublished', '==', false).limit(100).get()
  const items: OpsQueueItem[] = []

  for (const doc of news.docs) {
    const id = `news:${doc.id}`
    if (snoozed.has(snoozeId(DESK, id))) continue
    const d = doc.data()
    const emptyContent = !d.content || String(d.content).trim().length < 40
    items.push({
      id,
      desk: DESK,
      kind: 'triage',
      title: d.title || 'Untitled article',
      summary: truncate(
        emptyContent ? 'Unpublished — thin/empty content' : String(d.description || stripHtml(String(d.content || '')))
      ),
      status: 'unpublished',
      ageDays: ageDays(d.updatedAt || d.createdAt),
      suggestedAction: emptyContent ? 'Generate/expand article draft' : 'Review and publish',
      href: '/dashboard/admin/news',
      canDraft: true,
      meta: { source: 'news', docId: doc.id, emptyContent },
    })
  }

  return items.sort((a, b) => b.ageDays - a.ageDays)
}

async function listReminders(): Promise<OpsQueueItem[]> {
  const snoozed = await getActiveSnoozeKeys()
  const now = new Date()
  const news = await getAdminDb().collection('news').where('isPublished', '==', false).limit(100).get()
  const items: OpsQueueItem[] = []

  for (const doc of news.docs) {
    const d = doc.data()
    if (!isOlderThanDays(d.updatedAt || d.createdAt, STALE_DRAFT_DAYS, now)) continue
    const id = `news:${doc.id}`
    if (snoozed.has(snoozeId(DESK, id))) continue
    items.push({
      id,
      desk: DESK,
      kind: 'reminder',
      title: `Stale draft: ${d.title || doc.id}`,
      summary: `Unpublished for ${STALE_DRAFT_DAYS}+ days`,
      status: 'unpublished',
      ageDays: ageDays(d.updatedAt || d.createdAt, now),
      suggestedAction: 'Publish, revise, or delete draft',
      href: '/dashboard/admin/news',
      canDraft: true,
      meta: { source: 'news', docId: doc.id },
    })
  }

  return items
}

async function suggestDraft(refId: string, adminUid: string): Promise<OpsDraftResult> {
  const [kind, docId] = refId.split(':')
  if (kind !== 'news' || !docId) return { success: false, error: 'Invalid content ref id' }

  const ref = getAdminDb().collection('news').doc(docId)
  const snap = await ref.get()
  if (!snap.exists) return { success: false, error: 'Article not found' }
  const d = snap.data()!

  const topic = [
    d.title || '',
    d.description || '',
    stripHtml(String(d.content || '')).slice(0, 800),
  ]
    .filter(Boolean)
    .join('\n')

  if (topic.trim().length < 10) {
    return { success: false, error: 'Article needs a title or notes before AI can draft' }
  }

  const category = (d.category || 'general') as NewsCategory
  const result = await generateArticleDraft({
    topic,
    category,
    tone: category === 'press' ? 'statement' : category === 'event' ? 'event' : 'update',
    length: 'medium',
    notes: 'Expand existing unpublished draft for Transform Zimbabwe admin review. Keep unpublished.',
  })

  if (!result.success) {
    return { success: false, error: result.error }
  }

  await ref.set(
    {
      title: result.draft.title || d.title,
      description: result.draft.description || d.description,
      content: result.draft.contentHtml,
      author: result.draft.authorSuggestion || d.author || undefined,
      isPublished: false,
      updatedAt: FieldValue.serverTimestamp(),
      updatedBy: adminUid,
    },
    { merge: true }
  )

  return {
    success: true,
    subject: result.draft.title,
    bodyHtml: result.draft.contentHtml,
    message: 'Article fields updated as unpublished draft. Review in Articles admin before publishing.',
  }
}

async function runReminders() {
  const reminders = await listReminders()
  let notified = 0
  let skipped = 0
  for (const item of reminders) {
    const ok = await notifyAndLogReminder({
      desk: DESK,
      refId: item.id,
      kind: item.kind,
      title: `[Content] ${item.title}`,
      message: item.summary || item.suggestedAction,
      link: item.href,
    })
    if (ok) notified += 1
    else skipped += 1
  }
  return { notified, skipped }
}

export const contentDesk: OpsDesk = {
  id: DESK,
  label: 'Content',
  listTriage,
  listReminders,
  suggestDraft,
  runReminders,
}
