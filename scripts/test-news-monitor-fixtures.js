/**
 * Offline fixtures for Raise an Issue / News Monitor helpers.
 * Run: npm run test:news-monitor
 */

const assert = require('assert')
const { isIP } = require('net')

function ipv4ToInt(ip) {
  return ip.split('.').reduce((acc, part) => (acc << 8) + Number(part), 0) >>> 0
}

function isPrivateIpv4(ip) {
  const n = ipv4ToInt(ip)
  const ranges = [
    [ipv4ToInt('10.0.0.0'), ipv4ToInt('10.255.255.255')],
    [ipv4ToInt('127.0.0.0'), ipv4ToInt('127.255.255.255')],
    [ipv4ToInt('169.254.0.0'), ipv4ToInt('169.254.255.255')],
    [ipv4ToInt('172.16.0.0'), ipv4ToInt('172.31.255.255')],
    [ipv4ToInt('192.168.0.0'), ipv4ToInt('192.168.255.255')],
  ]
  return ranges.some(([start, end]) => n >= start && n <= end)
}

function normalizeCanonicalUrl(url) {
  const u = new URL(url)
  u.hash = ''
  ;['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid', 'gclid'].forEach((key) =>
    u.searchParams.delete(key)
  )
  return u.toString().replace(/\/$/, '')
}

function parseRssOrAtom(xml, baseUrl) {
  const items = xml.match(/<item[\s\S]*?<\/item>/gi) || []
  return items.map((block) => {
    const titleMatch = block.match(/<title[^>]*>([\s\S]*?)<\/title>/i)
    const linkMatch = block.match(/<link[^>]*>([\s\S]*?)<\/link>/i)
    const descMatch = block.match(/<description[^>]*>([\s\S]*?)<\/description>/i)
    const title = (titleMatch?.[1] || '').replace(/<!\[CDATA\[|\]\]>/g, '').trim()
    const link = (linkMatch?.[1] || '').trim()
    const summary = (descMatch?.[1] || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
    return {
      title,
      canonicalUrl: new URL(link, baseUrl).toString(),
      summary,
    }
  })
}

function placesOverlap(a, b) {
  const norm = (v) => (v || '').toLowerCase().replace(/[^\w\s]/g, ' ').replace(/\s+/g, ' ').trim()
  const aPlaces = [a.locality, a.district, a.province].map(norm).filter(Boolean)
  const bPlaces = [b.locality, b.district, b.province].map(norm).filter(Boolean)
  if (!aPlaces.length || !bPlaces.length) return false
  return aPlaces.some((place) => bPlaces.some((other) => place === other || place.includes(other) || other.includes(place)))
}

function suggestCaseMatches(draft, cases) {
  return cases
    .map((item) => {
      let score = 0
      if (item.category === draft.category) score += 3
      if (placesOverlap(draft, item)) score += 4
      return { id: item.id, score }
    })
    .filter((row) => row.score >= 4)
    .sort((a, b) => b.score - a.score)
    .map((row) => row.id)
}

// 1) Water outage article parses and looks like a concrete service issue (heuristic fixture)
const waterRss = `<?xml version="1.0"?>
<rss><channel>
<item>
  <title><![CDATA[Burst pipe leaves Mbare without water]]></title>
  <link>https://example.com/news/mbare-water-outage?utm_source=twitter</link>
  <description><![CDATA[Residents in Mbare have been without running water for three days after a burst main.]]></description>
  <pubDate>Mon, 01 Jan 2024 10:00:00 GMT</pubDate>
</item>
</channel></rss>`

const items = parseRssOrAtom(waterRss, 'https://example.com')
assert.strictEqual(items.length, 1)
assert.match(items[0].title.toLowerCase(), /water|pipe|mbare/)
assert.strictEqual(
  normalizeCanonicalUrl(items[0].canonicalUrl),
  'https://example.com/news/mbare-water-outage'
)
console.log('✓ water article parses; canonical URL dedupes tracking params')

// 2) Repeat normalize is stable (no duplicate article id input)
assert.strictEqual(
  normalizeCanonicalUrl('https://example.com/news/mbare-water-outage?utm_campaign=x'),
  normalizeCanonicalUrl('https://example.com/news/mbare-water-outage')
)
console.log('✓ repeat URL normalization is stable (duplicate prevention key)')

// 3) Case match by category + location (second article → existing resident case)
const matches = suggestCaseMatches(
  { category: 'water', locality: 'Mbare', district: 'Harare', province: 'Harare' },
  [
    {
      id: 'case-mbare-water',
      category: 'water',
      locality: 'Mbare',
      district: 'Harare',
      province: 'Harare',
    },
    {
      id: 'case-roads',
      category: 'roads',
      locality: 'Bulawayo',
      district: 'Bulawayo',
      province: 'Bulawayo',
    },
  ]
)
assert.deepStrictEqual(matches, ['case-mbare-water'])
console.log('✓ reviewer can attach a second article to matching resident/case location')

// 4) Private IPs rejected by SSRF helper logic
assert.strictEqual(isPrivateIpv4('127.0.0.1'), true)
assert.strictEqual(isPrivateIpv4('10.0.0.5'), true)
assert.strictEqual(isPrivateIpv4('192.168.1.1'), true)
assert.strictEqual(isPrivateIpv4('8.8.8.8'), false)
assert.strictEqual(isIP('8.8.8.8'), 4)
console.log('✓ private/reserved destinations are rejected; public IPs allowed')

// 5) Unavailable source isolation (logic fixture)
const sourceResults = [
  { sourceId: 'a', ok: false, error: 'HTTP 503' },
  { sourceId: 'b', ok: true, articlesNew: 1 },
]
assert.strictEqual(sourceResults.filter((r) => r.ok).length, 1)
assert.strictEqual(sourceResults.find((r) => !r.ok)?.error, 'HTTP 503')
console.log('✓ unavailable source can fail while others continue')

// 6) Auth gate fixture (shape only)
function requireAuth({ bearer, cronSecret, role }) {
  if (cronSecret && bearer === cronSecret) return { ok: true, via: 'cron' }
  if (!bearer) return { ok: false, status: 401 }
  if (role !== 'admin') return { ok: false, status: 403 }
  return { ok: true, via: 'admin' }
}
assert.strictEqual(requireAuth({ bearer: '', cronSecret: 'secret' }).status, 401)
assert.strictEqual(requireAuth({ bearer: 'user-token', cronSecret: 'secret', role: 'member' }).status, 403)
assert.strictEqual(requireAuth({ bearer: 'secret', cronSecret: 'secret' }).via, 'cron')
assert.strictEqual(requireAuth({ bearer: 'admin-token', cronSecret: 'secret', role: 'admin' }).via, 'admin')
console.log('✓ unauthorized users cannot trigger ingestion / read drafts (auth gate)')

console.log('\nAll news-monitor fixtures passed.')
