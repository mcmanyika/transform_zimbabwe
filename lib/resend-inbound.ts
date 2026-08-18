import type { Resend } from 'resend'

export function pickFirstString(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value
  }
  return ''
}

export function htmlToPlainText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Extract text/html from a Resend received-email API response or webhook metadata. */
export function extractBodyText(data: any): { text: string; html: string } {
  const directText = pickFirstString(
    data?.text,
    data?.textBody,
    data?.plain,
    data?.body,
    data?.snippet,
    data?.preview,
    data?.content?.text,
    data?.payload?.text,
    data?.email?.text,
    data?.email?.textBody
  )

  const directHtml = pickFirstString(
    data?.html,
    data?.htmlBody,
    data?.content?.html,
    data?.payload?.html,
    data?.email?.html,
    data?.email?.htmlBody
  )

  const contentParts = Array.isArray(data?.content) ? data.content : []
  const partText =
    contentParts
      .map((part: any) => pickFirstString(part?.text, part?.body, part?.value, part?.content))
      .find(Boolean) || ''
  const partHtml =
    contentParts.map((part: any) => pickFirstString(part?.html)).find(Boolean) || ''

  const html = directHtml || partHtml
  const text = directText || partText || (html ? htmlToPlainText(html) : '')

  return { text, html }
}

export function parseFromAddress(from: string): { fromEmail: string; fromName: string } {
  const raw = (from || '').trim()
  if (!raw) return { fromEmail: '', fromName: '' }

  if (raw.includes('<')) {
    const fromName = raw.split('<')[0].trim().replace(/"/g, '')
    const fromEmail = raw.match(/<(.+?)>/)?.[1] || raw
    return { fromEmail, fromName: fromName || fromEmail.split('@')[0] || '' }
  }

  return { fromEmail: raw, fromName: raw.split('@')[0] || '' }
}

export function formatToAddresses(to: unknown): string {
  if (Array.isArray(to)) return to.join(', ')
  return typeof to === 'string' ? to : ''
}

/**
 * Resend webhooks for email.received are metadata-only.
 * Fetch the full message via the Receiving API.
 */
export async function fetchReceivedEmailContent(
  resend: Resend,
  emailId: string
): Promise<{ text: string; html: string; detail: any | null }> {
  if (!emailId?.trim()) return { text: '', html: '', detail: null }

  const emailsApi = (resend as any).emails
  if (typeof emailsApi?.receiving?.get !== 'function') {
    console.warn('Resend receiving.get is unavailable in this SDK version')
    return { text: '', html: '', detail: null }
  }

  try {
    const response = await emailsApi.receiving.get(emailId)
    const detail = response?.data || response
    const { text, html } = extractBodyText(detail)
    return { text, html, detail }
  } catch (error) {
    console.error('Failed to fetch received email content:', emailId, error)
    return { text: '', html: '', detail: null }
  }
}

/** List received (inbound) emails from Resend. */
export async function listReceivedEmails(resend: Resend): Promise<any[]> {
  const emailsApi = (resend as any).emails
  if (typeof emailsApi?.receiving?.list !== 'function') {
    throw new Error('Resend receiving.list is unavailable')
  }

  const response = await emailsApi.receiving.list()
  const payload = response?.data ?? response
  if (Array.isArray(payload)) return payload
  if (Array.isArray(payload?.data)) return payload.data
  return []
}
