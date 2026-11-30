import { safeFetch } from './ssrf'
import { FETCH_RETRIES, FETCH_TIMEOUT_MS } from './constants'

export type ParsedFeedItem = {
  title: string
  canonicalUrl: string
  summary: string
  publishedAt: Date | null
  /** Transient body for classification only — not persisted */
  contentText: string
}

function decodeXmlEntities(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
}

function stripTags(html: string): string {
  return decodeXmlEntities(html)
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function tagContent(block: string, tag: string): string {
  const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i')
  const match = block.match(re)
  return match ? decodeXmlEntities(match[1].trim()) : ''
}

function attrFromTag(block: string, tag: string, attr: string): string {
  const re = new RegExp(`<${tag}[^>]*\\s${attr}=["']([^"']+)["'][^>]*/?>`, 'i')
  const match = block.match(re)
  return match ? match[1].trim() : ''
}

function parseDate(value: string): Date | null {
  if (!value) return null
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? null : d
}

function extractItems(xml: string): string[] {
  const items = xml.match(/<item[\s\S]*?<\/item>/gi) || []
  if (items.length) return items
  return xml.match(/<entry[\s\S]*?<\/entry>/gi) || []
}

export function parseRssOrAtom(xml: string, baseUrl: string): ParsedFeedItem[] {
  const items = extractItems(xml)
  const results: ParsedFeedItem[] = []

  for (const block of items) {
    const title = stripTags(tagContent(block, 'title') || 'Untitled')
    const link =
      tagContent(block, 'link') ||
      attrFromTag(block, 'link', 'href') ||
      tagContent(block, 'guid') ||
      tagContent(block, 'id')
    if (!link) continue

    let canonicalUrl: string
    try {
      canonicalUrl = new URL(link, baseUrl).toString()
    } catch {
      continue
    }

    const rawSummary =
      tagContent(block, 'description') ||
      tagContent(block, 'summary') ||
      tagContent(block, 'content:encoded') ||
      tagContent(block, 'content') ||
      ''
    const contentText = stripTags(rawSummary).slice(0, 8000)
    const summary = contentText.slice(0, 400)
    const publishedAt = parseDate(
      tagContent(block, 'pubDate') ||
        tagContent(block, 'published') ||
        tagContent(block, 'updated') ||
        tagContent(block, 'dc:date')
    )

    results.push({ title, canonicalUrl, summary, publishedAt, contentText })
  }

  return results
}

async function fetchWithRetries(url: string): Promise<string> {
  let lastError: Error | null = null
  for (let attempt = 0; attempt <= FETCH_RETRIES; attempt++) {
    try {
      const response = await safeFetch(url, { timeoutMs: FETCH_TIMEOUT_MS })
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`)
      }
      return await response.text()
    } catch (error: any) {
      lastError = error instanceof Error ? error : new Error(String(error))
      if (attempt < FETCH_RETRIES) {
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)))
      }
    }
  }
  throw lastError || new Error('Fetch failed')
}

export async function fetchFeedItems(feedUrl: string): Promise<ParsedFeedItem[]> {
  const xml = await fetchWithRetries(feedUrl)
  return parseRssOrAtom(xml, feedUrl)
}

export function normalizeCanonicalUrl(url: string): string {
  try {
    const u = new URL(url)
    u.hash = ''
    // Drop common tracking params
    ;['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid', 'gclid'].forEach(
      (key) => u.searchParams.delete(key)
    )
    return u.toString().replace(/\/$/, '')
  } catch {
    return url.trim()
  }
}
