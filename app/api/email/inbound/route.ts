import { NextRequest, NextResponse } from 'next/server'
import { Webhook } from 'svix'
import { Resend } from 'resend'
import { createInboundEmail } from '@/lib/firebase/firestore'
import {
  extractBodyText,
  fetchReceivedEmailContent,
  formatToAddresses,
  parseFromAddress,
} from '@/lib/resend-inbound'

const WEBHOOK_SECRET = process.env.RESEND_WEBHOOK_SECRET
const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null

/**
 * Resend Inbound Email Webhook
 *
 * Receives POST requests from Resend when an email is sent to your domain.
 * Configure this URL in Resend dashboard → Webhooks → email.received event.
 * URL: https://dcpzim.com/api/email/inbound
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.text()

    // Verify webhook signature if secret is configured
    if (WEBHOOK_SECRET) {
      const svixId = request.headers.get('svix-id')
      const svixTimestamp = request.headers.get('svix-timestamp')
      const svixSignature = request.headers.get('svix-signature')

      if (!svixId || !svixTimestamp || !svixSignature) {
        console.error('Missing svix headers')
        return NextResponse.json({ error: 'Missing webhook signature headers' }, { status: 401 })
      }

      const wh = new Webhook(WEBHOOK_SECRET)
      try {
        wh.verify(body, {
          'svix-id': svixId,
          'svix-timestamp': svixTimestamp,
          'svix-signature': svixSignature,
        })
      } catch (err) {
        console.error('Webhook signature verification failed:', err)
        return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 401 })
      }
    }

    const event = JSON.parse(body)

    // Only process email.received events
    if (event.type !== 'email.received') {
      return NextResponse.json({ received: true })
    }

    const data = event.data
    if (!data) {
      return NextResponse.json({ error: 'No data in event' }, { status: 400 })
    }

    const resendEmailId = data.email_id || data.id || undefined
    const { fromEmail, fromName } = parseFromAddress(data.from || '')
    const to = formatToAddresses(data.to)
    const subject = data.subject || '(No Subject)'

    // Webhook payload is metadata-only — fetch full body from Resend Receiving API.
    let body_text = ''
    let html = ''
    if (resend && resendEmailId) {
      const fetched = await fetchReceivedEmailContent(resend, resendEmailId)
      body_text = fetched.text
      html = fetched.html
    }

    // Fallback if API fetch failed but payload unexpectedly includes content.
    if (!body_text && !html) {
      const extracted = extractBodyText(data)
      body_text = extracted.text
      html = extracted.html
    }

    const emailId = await createInboundEmail({
      from: fromEmail,
      fromName: fromName || undefined,
      to,
      subject,
      body: body_text,
      html: html || undefined,
      isRead: false,
      isStarred: false,
      resendEmailId,
    })

    console.log('Inbound email stored:', emailId, 'from:', fromEmail, 'subject:', subject)

    return NextResponse.json({ success: true, id: emailId })
  } catch (error: any) {
    console.error('Error processing inbound email webhook:', error)
    return NextResponse.json(
      { error: 'Failed to process inbound email' },
      { status: 500 }
    )
  }
}
