import { getAdminDb } from '@/lib/firebase/admin'
import { generateEmailReply } from '@/lib/email-reply-ai'
import type { OpsDesk, OpsDraftResult } from '../types'
import type { OpsQueueItem } from '@/types'
import { ageDays, isOlderThanDays, truncate } from '../utils'
import { getActiveSnoozeKeys, notifyAndLogReminder, saveOpsEmailDraft, snoozeId } from '../store'

const DESK = 'membership' as const
const STALE_PENDING_DAYS = 3
const STALE_REFERRAL_DAYS = 7

function appName(d: Record<string, any>): string {
  return String(d.fullName || d.organisationName || d.representativeName || 'Applicant')
}

function appEmail(d: Record<string, any>): string {
  return String(d.emailAddress || d.representativeEmail || '')
}

async function listTriage(): Promise<OpsQueueItem[]> {
  const snoozed = await getActiveSnoozeKeys()
  const db = getAdminDb()
  const items: OpsQueueItem[] = []

  const pending = await db.collection('membershipApplications').where('status', '==', 'pending').limit(100).get()
  for (const doc of pending.docs) {
    const id = `app:${doc.id}`
    if (snoozed.has(snoozeId(DESK, id))) continue
    const d = doc.data()
    items.push({
      id,
      desk: DESK,
      kind: 'triage',
      title: appName(d),
      summary: truncate(`${d.type || 'individual'} — ${appEmail(d)}`),
      status: d.status,
      ageDays: ageDays(d.createdAt),
      suggestedAction: d.emailedAt ? 'Review application' : 'Review + draft acknowledgement',
      href: '/dashboard/admin/membership-applications',
      canDraft: Boolean(appEmail(d)),
      meta: { source: 'membershipApplications', docId: doc.id },
    })
  }

  const referrals = await db.collection('referrals').where('status', 'in', ['signed_up', 'applied']).limit(100).get()
  for (const doc of referrals.docs) {
    const id = `referral:${doc.id}`
    if (snoozed.has(snoozeId(DESK, id))) continue
    const d = doc.data()
    if (!isOlderThanDays(d.updatedAt || d.createdAt, STALE_REFERRAL_DAYS)) continue
    items.push({
      id,
      desk: DESK,
      kind: 'triage',
      title: `Referral: ${d.referredName || d.referredEmail || doc.id}`,
      summary: `Stuck at ${d.status}`,
      status: d.status,
      ageDays: ageDays(d.updatedAt || d.createdAt),
      suggestedAction: 'Nudge referrer funnel / check application',
      href: '/dashboard/admin/referrals',
      canDraft: Boolean(d.referredEmail),
      meta: { source: 'referrals', docId: doc.id },
    })
  }

  return items.sort((a, b) => b.ageDays - a.ageDays)
}

async function listReminders(): Promise<OpsQueueItem[]> {
  const snoozed = await getActiveSnoozeKeys()
  const now = new Date()
  const items: OpsQueueItem[] = []
  const db = getAdminDb()

  const pending = await db.collection('membershipApplications').where('status', '==', 'pending').limit(100).get()
  for (const doc of pending.docs) {
    const d = doc.data()
    if (d.emailedAt) continue
    if (!isOlderThanDays(d.createdAt, STALE_PENDING_DAYS, now)) continue
    const id = `app:${doc.id}`
    if (snoozed.has(snoozeId(DESK, id))) continue
    items.push({
      id,
      desk: DESK,
      kind: 'reminder',
      title: `Pending without email: ${appName(d)}`,
      summary: 'Application waiting and not yet emailed',
      status: d.status,
      ageDays: ageDays(d.createdAt, now),
      suggestedAction: 'Send acknowledgement draft',
      href: '/dashboard/admin/membership-applications',
      canDraft: Boolean(appEmail(d)),
      meta: { source: 'membershipApplications', docId: doc.id },
    })
  }

  const approved = await db.collection('membershipApplications').where('status', '==', 'approved').limit(100).get()
  for (const doc of approved.docs) {
    const d = doc.data()
    if (d.membershipNumber) continue
    if (!isOlderThanDays(d.updatedAt || d.createdAt, STALE_PENDING_DAYS, now)) continue
    const id = `app-card:${doc.id}`
    if (snoozed.has(snoozeId(DESK, id))) continue
    items.push({
      id,
      desk: DESK,
      kind: 'reminder',
      title: `Approved without card #: ${appName(d)}`,
      summary: 'Approved application missing membership number/card',
      status: d.status,
      ageDays: ageDays(d.updatedAt || d.createdAt, now),
      suggestedAction: 'Issue membership card',
      href: '/dashboard/admin/membership-cards',
      canDraft: Boolean(appEmail(d)),
      meta: { source: 'membershipApplications', docId: doc.id },
    })
  }

  return items
}

async function suggestDraft(refId: string, adminUid: string): Promise<OpsDraftResult> {
  const [kind, docId] = refId.split(':')
  if (!docId || (kind !== 'app' && kind !== 'app-card' && kind !== 'referral')) {
    return { success: false, error: 'Invalid membership ref id' }
  }

  if (kind === 'referral') {
    const snap = await getAdminDb().collection('referrals').doc(docId).get()
    if (!snap.exists) return { success: false, error: 'Referral not found' }
    const d = snap.data()!
    if (!d.referredEmail) return { success: false, error: 'No referred email' }
    const result = await generateEmailReply({
      fromEmail: String(d.referredEmail),
      fromName: String(d.referredName || ''),
      subject: 'Your Transform Zimbabwe membership referral',
      incomingBody: `Referral status is currently "${d.status}". Encourage next step toward membership application/payment.`,
      instructions: 'Friendly nudge to complete membership. Do not invent fees or deadlines.',
    })
    if (!result.success || !result.bodyHtml) {
      return { success: false, error: result.error || 'Draft failed' }
    }
    const subject = 'Complete your Transform Zimbabwe membership'
    const draftId = await saveOpsEmailDraft({
      context: 'membership',
      targetId: `referral_${docId}`,
      recipientEmail: String(d.referredEmail),
      recipientName: String(d.referredName || ''),
      subject,
      body: result.bodyHtml,
      createdBy: adminUid,
    })
    return {
      success: true,
      subject,
      bodyHtml: result.bodyHtml,
      recipientEmail: String(d.referredEmail),
      recipientName: String(d.referredName || ''),
      draftId,
      context: 'membership',
    }
  }

  const snap = await getAdminDb().collection('membershipApplications').doc(docId).get()
  if (!snap.exists) return { success: false, error: 'Application not found' }
  const d = snap.data()!
  const email = appEmail(d)
  if (!email) return { success: false, error: 'Application has no email' }
  const name = appName(d)
  const result = await generateEmailReply({
    fromEmail: email,
    fromName: name,
    subject: 'Membership application',
    incomingBody: [
      `Type: ${d.type}`,
      `Status: ${d.status}`,
      `Province: ${d.province || d.provincesOfOperation || 'n/a'}`,
      `Participation: ${(d.participationAreas || []).join(', ') || 'n/a'}`,
    ].join('\n'),
    instructions:
      d.status === 'approved'
        ? 'Congratulate approval and explain next steps for membership card / engagement. Do not invent card numbers.'
        : 'Acknowledge receipt of membership application and set expectation that staff will review. Do not approve/reject in this draft.',
  })
  if (!result.success || !result.bodyHtml) {
    return { success: false, error: result.error || 'Draft failed' }
  }
  const subject =
    d.status === 'approved'
      ? 'Your Transform Zimbabwe membership application'
      : 'We received your membership application'
  const draftId = await saveOpsEmailDraft({
    context: 'membership',
    targetId: docId,
    recipientEmail: email,
    recipientName: name,
    subject,
    body: result.bodyHtml,
    createdBy: adminUid,
  })
  return {
    success: true,
    subject,
    bodyHtml: result.bodyHtml,
    recipientEmail: email,
    recipientName: name,
    draftId,
    context: 'membership',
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
      title: `[Membership] ${item.title}`,
      message: item.summary || item.suggestedAction,
      link: item.href,
    })
    if (ok) notified += 1
    else skipped += 1
  }
  return { notified, skipped }
}

export const membershipDesk: OpsDesk = {
  id: DESK,
  label: 'Membership',
  listTriage,
  listReminders,
  suggestDraft,
  runReminders,
}
