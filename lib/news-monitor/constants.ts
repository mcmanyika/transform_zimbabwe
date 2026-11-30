import type { IssueServiceCategory, NewsMonitorIngestionMethod } from '@/types'

export const ISSUE_CATEGORIES: IssueServiceCategory[] = [
  'water',
  'sewage',
  'waste',
  'roads',
  'transport',
  'electricity',
  'clinics',
  'schools',
  'other',
]

export function categoryLabel(category: IssueServiceCategory): string {
  const labels: Record<IssueServiceCategory, string> = {
    water: 'Water',
    sewage: 'Sewage',
    waste: 'Waste collection',
    roads: 'Roads',
    transport: 'Public transport',
    electricity: 'Electricity',
    clinics: 'Clinics',
    schools: 'Schools',
    other: 'Other',
  }
  return labels[category]
}

export const DEFAULT_MAX_ARTICLES_PER_SOURCE = 10
export const FIRST_RUN_LOOKBACK_DAYS = 7
export const FETCH_TIMEOUT_MS = 15_000
export const FETCH_RETRIES = 2

export type SeedSource = {
  id: string
  publisherName: string
  homepageUrl: string
  feedOrSectionUrl: string
  ingestionMethod: NewsMonitorIngestionMethod
  notes?: string
}

/** All seeded disabled until a usable feed / permitted source is confirmed. */
export const SEED_NEWS_SOURCES: SeedSource[] = [
  {
    id: 'cite-zimbabwe',
    publisherName: 'CITE Zimbabwe',
    homepageUrl: 'https://cite.org.zw/',
    feedOrSectionUrl: 'https://cite.org.zw/',
    ingestionMethod: 'manual',
    notes: 'Confirm RSS or permitted article listing before enabling.',
  },
  {
    id: 'tellzim',
    publisherName: 'TellZim News',
    homepageUrl: 'https://tellzim.com/',
    feedOrSectionUrl: 'https://tellzim.com/',
    ingestionMethod: 'manual',
    notes: 'Confirm RSS or permitted article listing before enabling.',
  },
  {
    id: 'newsday',
    publisherName: 'NewsDay',
    homepageUrl: 'https://www.newsday.co.zw/',
    feedOrSectionUrl: 'https://www.newsday.co.zw/',
    ingestionMethod: 'manual',
    notes: 'Confirm RSS or permitted article listing before enabling.',
  },
  {
    id: 'herald',
    publisherName: 'The Herald',
    homepageUrl: 'https://www.heraldonline.co.zw/',
    feedOrSectionUrl: 'https://www.heraldonline.co.zw/',
    ingestionMethod: 'manual',
    notes: 'May overlap with Chronicle / Sunday News. Confirm feed before enabling.',
  },
  {
    id: 'southern-eye',
    publisherName: 'The Southern Eye',
    homepageUrl: 'https://www.southerneye.co.zw/',
    feedOrSectionUrl: 'https://www.southerneye.co.zw/',
    ingestionMethod: 'manual',
    notes: 'Confirm RSS or permitted article listing before enabling.',
  },
  {
    id: 'masvingo-mirror',
    publisherName: 'Masvingo Mirror',
    homepageUrl: 'https://masvingomirror.com/',
    feedOrSectionUrl: 'https://masvingomirror.com/',
    ingestionMethod: 'manual',
    notes: 'Confirm RSS or permitted article listing before enabling.',
  },
  {
    id: 'chronicle',
    publisherName: 'The Chronicle',
    homepageUrl: 'https://www.heraldonline.co.zw/',
    feedOrSectionUrl: 'https://www.heraldonline.co.zw/',
    ingestionMethod: 'manual',
    notes: 'Discover under Chronicle on heraldonline.co.zw. Overlaps with Herald.',
  },
  {
    id: 'sunday-news',
    publisherName: 'Sunday News',
    homepageUrl: 'https://www.heraldonline.co.zw/sundaynews/',
    feedOrSectionUrl: 'https://www.heraldonline.co.zw/sundaynews/',
    ingestionMethod: 'manual',
    notes: 'May overlap with Herald / Chronicle. Confirm feed before enabling.',
  },
  {
    id: '263chat',
    publisherName: '263Chat',
    homepageUrl: 'https://www.263chat.com/',
    feedOrSectionUrl: 'https://www.263chat.com/',
    ingestionMethod: 'manual',
    notes: 'Confirm RSS or permitted article listing before enabling.',
  },
  {
    id: 'news-co-zw-council',
    publisherName: 'News.co.zw',
    homepageUrl: 'https://news.co.zw/',
    feedOrSectionUrl: 'https://news.co.zw/topics/council',
    ingestionMethod: 'manual',
    notes: 'Council topic page. Confirm RSS or permitted listing before enabling. Prefer original publisher when aggregating.',
  },
]
