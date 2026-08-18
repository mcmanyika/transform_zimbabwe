import { NextResponse } from 'next/server'
import { Resend } from 'resend'
import { createInboundEmail } from '@/lib/firebase/firestore'
import { getAdminDb } from '@/lib/firebase/admin'
import {
  extractBodyText,
  fetchReceivedEmailContent,
  formatToAddresses,
  listReceivedEmails,
  parseFromAddress,
} from '@/lib/resend-inbound'

export const dynamic = 'force-dynamic'
export const revalidate = 0

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null

/**
 * Sync received emails from Resend API into Firestore.
 * POST /api/email/sync
 *
 * Fetches received emails from Resend and stores them in Firestore.
 * Also backfills body/html for existing records that were stored without content.
 */
export async function POST() {
  try {
    if (!resend) {
      return NextResponse.json({ error: 'RESEND_API_KEY is not configured' }, { status: 500 })
    }

    const emails = await listReceivedEmails(resend)
    const seenIds = new Set<string>()
    let synced = 0
    let backfilled = 0

    for (const email of emails) {
      if (email.id) {
        if (seenIds.has(email.id)) continue
        seenIds.add(email.id)
      }

      const resendEmailId = email.id || undefined
      let detailEmail: any = email

      if (resendEmailId) {
        const fetched = await fetchReceivedEmailContent(resend, resendEmailId)
        if (fetched.detail) detailEmail = fetched.detail
      }

      const from = detailEmail.from || email.from || ''
      const { fromEmail, fromName } = parseFromAddress(from)
      const to = formatToAddresses(detailEmail.to ?? email.to)
      const subject = detailEmail.subject || email.subject || '(No Subject)'

      const extracted = extractBodyText(detailEmail)
      const fallbackExtracted = detailEmail === email ? extracted : extractBodyText(email)
      const bodyText = extracted.text || fallbackExtracted.text
      const html = extracted.html || fallbackExtracted.html || undefined

      try {
        await createInboundEmail({
          from: fromEmail,
          fromName: fromName || undefined,
          to,
          subject,
          body: bodyText,
          html,
          isRead: false,
          isStarred: false,
          resendEmailId,
        })
        synced++
      } catch (writeError) {
        console.error('Failed to store synced email:', email.id, writeError)
      }
    }

    // Backfill existing Firestore rows stored before body fetch was implemented.
    try {
      const adminDb = getAdminDb()
      const snap = await adminDb.collection('inboundEmails').orderBy('createdAt', 'desc').limit(500).get()

      for (const docSnap of snap.docs) {
        const data = docSnap.data()
        const resendEmailId = (data.resendEmailId || '').trim()
        const hasBody = Boolean((data.body || '').trim())
        const hasHtml = Boolean((data.html || '').trim())
        if (!resendEmailId || (hasBody && hasHtml)) continue

        const fetched = await fetchReceivedEmailContent(resend, resendEmailId)
        if (!fetched.text && !fetched.html) continue

        await createInboundEmail({
          from: data.from || '',
          fromName: data.fromName,
          to: data.to || '',
          subject: data.subject || '(No Subject)',
          body: fetched.text || data.body || '',
          html: fetched.html || data.html,
          isRead: Boolean(data.isRead),
          isStarred: Boolean(data.isStarred),
          resendEmailId,
        })
        backfilled++
      }
    } catch (backfillError) {
      console.warn('Inbound email backfill skipped:', backfillError)
    }

    return NextResponse.json({
      success: true,
      synced,
      backfilled,
      total: emails.length,
    })
  } catch (error: any) {
    console.error('Error syncing emails:', error)
    return NextResponse.json(
      { error: 'Failed to sync emails: ' + (error.message || 'Unknown error') },
      { status: 500 }
    )
  }
}
