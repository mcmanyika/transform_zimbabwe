import { getAdminDb } from '@/lib/firebase/admin'
import { generateEmailReply } from '@/lib/email-reply-ai'
import type { OpsDesk, OpsDraftResult } from '../types'
import type { OpsQueueItem } from '@/types'
import { ageDays, isOlderThanDays, truncate } from '../utils'
import { getActiveSnoozeKeys, notifyAndLogReminder, saveOpsEmailDraft, snoozeId } from '../store'

const DESK = 'party' as const
const STUCK_DAYS = 7

async function listTriage(): Promise<OpsQueueItem[]> {
  const snoozed = await getActiveSnoozeKeys()
  const db = getAdminDb()
  const items: OpsQueueItem[] = []

  const interests = await db.collection('partyInterestSubmissions').where('status', '==', 'new').limit(100).get()
  for (const doc of interests.docs) {
    const id = `interest:${doc.id}`
    if (snoozed.has(snoozeId(DESK, id))) continue
    const d = doc.data()
    items.push({
      id,
      desk: DESK,
      kind: 'triage',
      title: d.fullName || 'Party interest',
      summary: truncate(`${d.roleInterest || ''} — ${d.province || ''} — ${d.message || ''}`),
      status: d.status,
      ageDays: ageDays(d.createdAt),
      suggestedAction: 'Contact interest lead',
      href: '/dashboard/admin/party',
      canDraft: Boolean(d.email),
      meta: { source: 'partyInterestSubmissions', docId: doc.id },
    })
  }

  for (const status of ['submitted', 'under_review'] as const) {
    const noms = await db
      .collection('partyLeadershipNominations')
      .where('status', '==', status)
      .limit(100)
      .get()
    for (const doc of noms.docs) {
      const id = `nomination:${doc.id}`
      if (snoozed.has(snoozeId(DESK, id))) continue
      const d = doc.data()
      items.push({
        id,
        desk: DESK,
        kind: 'triage',
        title: `${d.nomineeName || 'Nominee'} (${d.positionType || 'position'})`,
        summary: truncate(`${d.nominationType || ''} — ${d.submittedByName || ''}`),
        status: d.status,
        ageDays: ageDays(d.updatedAt || d.createdAt),
        suggestedAction: 'Review nomination',
        href: '/dashboard/admin/party-nominations',
        canDraft: Boolean(d.submittedByEmail || d.nomineeEmail),
        meta: { source: 'partyLeadershipNominations', docId: doc.id },
      })
    }
  }

  return items.sort((a, b) => b.ageDays - a.ageDays)
}

async function listReminders(): Promise<OpsQueueItem[]> {
  const snoozed = await getActiveSnoozeKeys()
  const now = new Date()
  const items: OpsQueueItem[] = []
  const db = getAdminDb()

  const contacted = await db
    .collection('partyInterestSubmissions')
    .where('status', '==', 'contacted')
    .limit(100)
    .get()
  for (const doc of contacted.docs) {
    const d = doc.data()
    if (!isOlderThanDays(d.updatedAt || d.createdAt, STUCK_DAYS, now)) continue
    const id = `interest:${doc.id}`
    if (snoozed.has(snoozeId(DESK, id))) continue
    items.push({
      id,
      desk: DESK,
      kind: 'reminder',
      title: `Stuck contacted: ${d.fullName || doc.id}`,
      summary: `No conversion after ${STUCK_DAYS}+ days`,
      status: d.status,
      ageDays: ageDays(d.updatedAt || d.createdAt, now),
      suggestedAction: 'Follow up or archive',
      href: '/dashboard/admin/party',
      canDraft: Boolean(d.email),
      meta: { source: 'partyInterestSubmissions', docId: doc.id },
    })
  }

  const underReview = await db
    .collection('partyLeadershipNominations')
    .where('status', '==', 'under_review')
    .limit(100)
    .get()
  for (const doc of underReview.docs) {
    const d = doc.data()
    if (!isOlderThanDays(d.updatedAt || d.createdAt, STUCK_DAYS, now)) continue
    const id = `nomination:${doc.id}`
    if (snoozed.has(snoozeId(DESK, id))) continue
    items.push({
      id,
      desk: DESK,
      kind: 'reminder',
      title: `Nomination stuck in review: ${d.nomineeName || doc.id}`,
      summary: `Under review for ${STUCK_DAYS}+ days`,
      status: d.status,
      ageDays: ageDays(d.updatedAt || d.createdAt, now),
      suggestedAction: 'Advance or reject nomination',
      href: '/dashboard/admin/party-nominations',
      canDraft: Boolean(d.submittedByEmail || d.nomineeEmail),
      meta: { source: 'partyLeadershipNominations', docId: doc.id },
    })
  }

  return items
}

async function suggestDraft(refId: string, adminUid: string): Promise<OpsDraftResult> {
  const [kind, docId] = refId.split(':')
  if (!docId) return { success: false, error: 'Invalid party ref id' }

  if (kind === 'interest') {
    const snap = await getAdminDb().collection('partyInterestSubmissions').doc(docId).get()
    if (!snap.exists) return { success: false, error: 'Interest submission not found' }
    const d = snap.data()!
    if (!d.email) return { success: false, error: 'No email on interest submission' }
    const result = await generateEmailReply({
      fromEmail: String(d.email),
      fromName: String(d.fullName || ''),
      subject: 'Party interest',
      incomingBody: [
        `Role interest: ${d.roleInterest}`,
        `Province: ${d.province}`,
        `Message: ${d.message}`,
        `Status: ${d.status}`,
      ].join('\n'),
      instructions:
        'Thank them for interest in Transform Zimbabwe party work. Acknowledge their role interest. Invite a next conversation without inventing meeting times.',
    })
    if (!result.success || !result.bodyHtml) {
      return { success: false, error: result.error || 'Draft failed' }
    }
    const subject = 'Thank you for your interest in Transform Zimbabwe'
    const draftId = await saveOpsEmailDraft({
      context: 'party',
      targetId: docId,
      recipientEmail: String(d.email),
      recipientName: String(d.fullName || ''),
      subject,
      body: result.bodyHtml,
      createdBy: adminUid,
    })
    return {
      success: true,
      subject,
      bodyHtml: result.bodyHtml,
      recipientEmail: String(d.email),
      recipientName: String(d.fullName || ''),
      draftId,
      context: 'party',
    }
  }

  if (kind === 'nomination') {
    const snap = await getAdminDb().collection('partyLeadershipNominations').doc(docId).get()
    if (!snap.exists) return { success: false, error: 'Nomination not found' }
    const d = snap.data()!
    const email = String(d.submittedByEmail || d.nomineeEmail || '')
    if (!email) return { success: false, error: 'No email on nomination' }
    const result = await generateEmailReply({
      fromEmail: email,
      fromName: String(d.submittedByName || d.nomineeName || ''),
      subject: 'Leadership nomination',
      incomingBody: [
        `Nominee: ${d.nomineeName}`,
        `Position: ${d.positionType}`,
        `Status: ${d.status}`,
        `Type: ${d.nominationType}`,
      ].join('\n'),
      instructions:
        'Acknowledge the leadership nomination is under review. Do not imply selection. Keep formal and fair.',
    })
    if (!result.success || !result.bodyHtml) {
      return { success: false, error: result.error || 'Draft failed' }
    }
    const subject = 'Update on your Transform Zimbabwe nomination'
    const draftId = await saveOpsEmailDraft({
      context: 'party',
      targetId: docId,
      recipientEmail: email,
      recipientName: String(d.submittedByName || d.nomineeName || ''),
      subject,
      body: result.bodyHtml,
      createdBy: adminUid,
    })
    return {
      success: true,
      subject,
      bodyHtml: result.bodyHtml,
      recipientEmail: email,
      recipientName: String(d.submittedByName || d.nomineeName || ''),
      draftId,
      context: 'party',
    }
  }

  return { success: false, error: 'Draft not supported for this party item' }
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
      title: `[Party] ${item.title}`,
      message: item.summary || item.suggestedAction,
      link: item.href,
    })
    if (ok) notified += 1
    else skipped += 1
  }
  return { notified, skipped }
}

export const partyDesk: OpsDesk = {
  id: DESK,
  label: 'Party',
  listTriage,
  listReminders,
  suggestDraft,
  runReminders,
}
