import type { IssueCase, IssueServiceCategory, RaiseIssueSubmission } from '@/types'

function normalizePlace(value?: string | null): string {
  return (value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function placesOverlap(
  a: { locality?: string | null; district?: string | null; province?: string | null },
  b: { locality?: string | null; district?: string | null; province?: string | null }
): boolean {
  const aPlaces = [a.locality, a.district, a.province].map(normalizePlace).filter(Boolean)
  const bPlaces = [b.locality, b.district, b.province].map(normalizePlace).filter(Boolean)
  if (!aPlaces.length || !bPlaces.length) return false
  return aPlaces.some((place) => bPlaces.some((other) => place === other || place.includes(other) || other.includes(place)))
}

function datesClose(a?: string | null, b?: string | null): boolean {
  if (!a || !b) return true // unknown dates do not block a soft match
  const da = Date.parse(a)
  const db = Date.parse(b)
  if (Number.isNaN(da) || Number.isNaN(db)) return true
  const diffDays = Math.abs(da - db) / (1000 * 60 * 60 * 24)
  return diffDays <= 14
}

export type MatchCandidate = {
  id: string
  category: IssueServiceCategory
  locality?: string | null
  district?: string | null
  province?: string | null
  incidentDate?: string | null
  title?: string
}

export function suggestCaseMatches(
  draft: {
    category: IssueServiceCategory
    locality?: string | null
    district?: string | null
    province?: string | null
    incidentDate?: string | null
  },
  cases: MatchCandidate[],
  limit = 5
): string[] {
  const scored = cases
    .map((item) => {
      let score = 0
      if (item.category === draft.category) score += 3
      if (placesOverlap(draft, item)) score += 4
      if (datesClose(draft.incidentDate, item.incidentDate)) score += 1
      return { id: item.id, score }
    })
    .filter((row) => row.score >= 4)
    .sort((a, b) => b.score - a.score)

  return scored.slice(0, limit).map((row) => row.id)
}

export function caseToMatchCandidate(c: IssueCase): MatchCandidate {
  return {
    id: c.id,
    category: c.category,
    locality: c.locality,
    district: c.district,
    province: c.province,
    incidentDate: c.incidentDate,
    title: c.title,
  }
}

/** Resident submissions — only non-PII fields for matching (never send contact info to AI). */
export function submissionToMatchCandidate(s: RaiseIssueSubmission): MatchCandidate {
  return {
    id: `submission:${s.id}`,
    category: s.category,
    locality: s.locality,
    district: s.district,
    province: s.province,
    incidentDate: s.incidentDate,
    title: s.summary.slice(0, 80),
  }
}
