import {
  DEFAULT_MAX_ARTICLES_PER_SOURCE,
  FIRST_RUN_LOOKBACK_DAYS,
} from './constants'
import { classifyArticle } from './classify'
import { caseToMatchCandidate, suggestCaseMatches, submissionToMatchCandidate } from './match'
import { fetchFeedItems, normalizeCanonicalUrl } from './rss'
import { getAdminDb } from '@/lib/firebase/admin'
import {
  createArticleIfAbsent,
  createDraft,
  createRun,
  listNewsMonitorSources,
  listOpenCases,
  listRaiseIssueSubmissions,
  listRuns,
  markSourceCheck,
  updateRun,
  articleIdFromCanonicalUrl,
} from './store'
import type { NewsMonitorSource, NewsMonitorSourceRunResult } from '@/types'

function maxArticlesPerSource(): number {
  const raw = Number(process.env.NEWS_MONITOR_MAX_ARTICLES_PER_SOURCE || DEFAULT_MAX_ARTICLES_PER_SOURCE)
  return Number.isFinite(raw) && raw > 0 ? Math.min(raw, 50) : DEFAULT_MAX_ARTICLES_PER_SOURCE
}

async function isFirstSuccessfulRun(): Promise<boolean> {
  const runs = await listRuns(5)
  return !runs.some((run) => run.status === 'completed')
}

async function processSource(
  source: NewsMonitorSource,
  lookbackDays: number | null,
  matchPool: ReturnType<typeof caseToMatchCandidate>[]
): Promise<NewsMonitorSourceRunResult> {
  const result: NewsMonitorSourceRunResult = {
    sourceId: source.id,
    publisherName: source.publisherName,
    ok: false,
    articlesSeen: 0,
    articlesNew: 0,
    draftsCreated: 0,
  }

  try {
    if (source.ingestionMethod === 'manual') {
      throw new Error('Source is manual-only — enable RSS/HTML or add articles manually')
    }

    if (source.ingestionMethod !== 'rss') {
      throw new Error(`Ingestion method "${source.ingestionMethod}" is not implemented yet — use RSS or manual entry`)
    }

    const items = await fetchFeedItems(source.feedOrSectionUrl)
    const cutoff =
      lookbackDays != null
        ? Date.now() - lookbackDays * 24 * 60 * 60 * 1000
        : null

    const capped = items.slice(0, maxArticlesPerSource())
    result.articlesSeen = capped.length

    for (const item of capped) {
      if (cutoff && item.publishedAt && item.publishedAt.getTime() < cutoff) {
        continue
      }

      const canonicalUrl = normalizeCanonicalUrl(item.canonicalUrl)
      const articleId = articleIdFromCanonicalUrl(canonicalUrl)
      const draftId = `draft_${articleId}`

      // Skip AI if this article/draft was already processed (idempotent re-runs)
      const existingDraft = await getAdminDb().collection('newsMonitorDrafts').doc(draftId).get()
      if (existingDraft.exists) {
        continue
      }

      const { article, created } = await createArticleIfAbsent({
        sourceId: source.id,
        publisherName: source.publisherName,
        canonicalUrl,
        title: item.title,
        summary: item.summary,
        publishedAt: item.publishedAt,
      })
      if (created) result.articlesNew += 1

      // If article exists but was previously classified as non-issue, skip re-classify
      if (!created) {
        const existingArticle = await getAdminDb().collection('newsMonitorArticles').doc(article.id).get()
        if (existingArticle.exists && !existingDraft.exists) {
          // Fall through to classify only once per article via processed flag
          const data = existingArticle.data() || {}
          if (data.classifiedOnce) continue
        }
      }

      let classification
      try {
        classification = await classifyArticle({
          title: item.title,
          summary: item.summary,
          contentText: item.contentText || item.summary,
          publisherName: source.publisherName,
          canonicalUrl,
          publishedAt: item.publishedAt,
        })
      } catch (error: any) {
        console.error(`Classification failed for ${canonicalUrl}:`, error?.message || error)
        continue
      }

      await getAdminDb()
        .collection('newsMonitorArticles')
        .doc(article.id)
        .set({ classifiedOnce: true }, { merge: true })

      if (!classification.isConcreteServiceIssue) {
        continue
      }

      const suggestedCaseIds = suggestCaseMatches(
        {
          category: classification.category,
          locality: classification.locality,
          district: classification.district,
          province: classification.province,
          incidentDate: classification.incidentDate,
        },
        matchPool
      ).filter((id) => !id.startsWith('submission:'))

      const draftResult = await createDraft({
        id: draftId,
        articleId: article.id || articleId,
        sourceId: source.id,
        publisherName: source.publisherName,
        canonicalUrl,
        title: item.title,
        summary: classification.summary || item.summary,
        category: classification.category,
        locality: classification.locality,
        district: classification.district,
        province: classification.province,
        incidentDate: classification.incidentDate,
        incidentDateEnd: classification.incidentDateEnd,
        publishedAt: item.publishedAt,
        impactOnResidents: classification.impactOnResidents,
        urgency: classification.urgency,
        suggestedAuthority: classification.suggestedAuthority,
        suggestedAuthorityReason: classification.suggestedAuthorityReason,
        authorityUnverified: true,
        missingDetails: classification.missingDetails || [],
        suggestedCaseIds,
        reviewStatus: 'pending',
      })

      if (draftResult.created) result.draftsCreated += 1
    }

    result.ok = true
    await markSourceCheck(source.id, { ok: true })
  } catch (error: any) {
    result.ok = false
    result.error = error?.message || String(error)
    await markSourceCheck(source.id, { ok: false, error: result.error })
  }

  return result
}

export async function runNewsMonitorIngestion(input: {
  triggeredBy: 'cron' | 'admin' | 'seed'
  triggeredByUid?: string
  sourceId?: string
}): Promise<{ runId: string; sourceResults: NewsMonitorSourceRunResult[] }> {
  const startedAt = new Date()
  const runId = await createRun({
    status: 'running',
    triggeredBy: input.triggeredBy,
    triggeredByUid: input.triggeredByUid,
    startedAt,
    sourceResults: [],
  })

  try {
    const sources = await listNewsMonitorSources()
    const targets = sources.filter((s) => s.enabled && (!input.sourceId || s.id === input.sourceId))

    const firstRun = await isFirstSuccessfulRun()
    const lookbackDays = firstRun ? FIRST_RUN_LOOKBACK_DAYS : null

    const [cases, submissions] = await Promise.all([listOpenCases(), listRaiseIssueSubmissions()])
    const matchPool = [
      ...cases.map(caseToMatchCandidate),
      ...submissions.map(submissionToMatchCandidate),
    ]

    const sourceResults: NewsMonitorSourceRunResult[] = []
    for (const source of targets) {
      // Process independently — failures do not stop other sources
      const result = await processSource(source, lookbackDays, matchPool)
      sourceResults.push(result)
    }

    if (!targets.length) {
      sourceResults.push({
        sourceId: '_none',
        publisherName: '(none)',
        ok: true,
        articlesSeen: 0,
        articlesNew: 0,
        draftsCreated: 0,
        error: 'No enabled sources. Enable a source with a usable RSS feed, or add articles manually.',
      })
    }

    await updateRun(runId, {
      status: 'completed',
      finishedAt: new Date(),
      sourceResults,
    })

    return { runId, sourceResults }
  } catch (error: any) {
    await updateRun(runId, {
      status: 'failed',
      finishedAt: new Date(),
      error: error?.message || String(error),
      sourceResults: [],
    })
    throw error
  }
}
