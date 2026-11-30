import { lookup } from 'dns/promises'
import { isIP } from 'net'

const BLOCKED_HOSTNAMES = new Set(['localhost', 'metadata.google.internal'])

function ipv4ToInt(ip: string): number {
  return ip.split('.').reduce((acc, part) => (acc << 8) + Number(part), 0) >>> 0
}

function isPrivateIpv4(ip: string): boolean {
  const n = ipv4ToInt(ip)
  const ranges: Array<[number, number]> = [
    [ipv4ToInt('0.0.0.0'), ipv4ToInt('0.255.255.255')],
    [ipv4ToInt('10.0.0.0'), ipv4ToInt('10.255.255.255')],
    [ipv4ToInt('127.0.0.0'), ipv4ToInt('127.255.255.255')],
    [ipv4ToInt('169.254.0.0'), ipv4ToInt('169.254.255.255')],
    [ipv4ToInt('172.16.0.0'), ipv4ToInt('172.31.255.255')],
    [ipv4ToInt('192.168.0.0'), ipv4ToInt('192.168.255.255')],
    [ipv4ToInt('100.64.0.0'), ipv4ToInt('100.127.255.255')],
  ]
  return ranges.some(([start, end]) => n >= start && n <= end)
}

function isPrivateIpv6(ip: string): boolean {
  const normalized = ip.toLowerCase()
  return (
    normalized === '::1' ||
    normalized.startsWith('fc') ||
    normalized.startsWith('fd') ||
    normalized.startsWith('fe80')
  )
}

export function isPrivateOrReservedIp(ip: string): boolean {
  const version = isIP(ip)
  if (version === 4) return isPrivateIpv4(ip)
  if (version === 6) return isPrivateIpv6(ip)
  return true
}

export async function assertSafePublicHttpsUrl(rawUrl: string): Promise<URL> {
  let parsed: URL
  try {
    parsed = new URL(rawUrl)
  } catch {
    throw new Error('Invalid URL')
  }

  if (parsed.protocol !== 'https:') {
    throw new Error('Only HTTPS URLs are allowed')
  }

  const hostname = parsed.hostname.toLowerCase()
  if (BLOCKED_HOSTNAMES.has(hostname) || hostname.endsWith('.local') || hostname.endsWith('.internal')) {
    throw new Error('Hostname is not allowed')
  }

  if (isIP(hostname)) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new Error('Private or reserved IP addresses are not allowed')
    }
    return parsed
  }

  const records = await lookup(hostname, { all: true, verbatim: true })
  if (!records.length) {
    throw new Error('Unable to resolve hostname')
  }
  for (const record of records) {
    if (isPrivateOrReservedIp(record.address)) {
      throw new Error('Hostname resolves to a private or reserved address')
    }
  }

  return parsed
}

/**
 * Fetch with redirect validation. Each hop must remain public HTTPS.
 */
export async function safeFetch(
  rawUrl: string,
  init?: RequestInit & { timeoutMs?: number; maxRedirects?: number }
): Promise<Response> {
  const timeoutMs = init?.timeoutMs ?? 15_000
  const maxRedirects = init?.maxRedirects ?? 5
  let current = await assertSafePublicHttpsUrl(rawUrl)

  for (let i = 0; i <= maxRedirects; i++) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    try {
      const response = await fetch(current.toString(), {
        ...init,
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'TransformZimbabwe-NewsMonitor/1.0',
          Accept: 'application/rss+xml, application/xml, text/xml, text/html, application/json, */*',
          ...(init?.headers || {}),
        },
      })

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location')
        if (!location) throw new Error('Redirect missing Location header')
        current = await assertSafePublicHttpsUrl(new URL(location, current).toString())
        continue
      }

      return response
    } finally {
      clearTimeout(timer)
    }
  }

  throw new Error('Too many redirects')
}
