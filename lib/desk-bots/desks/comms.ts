import { getAdminDb } from '@/lib/firebase/admin'
import { generateEmailReply } from '@/lib/email-reply-ai'
import type { OpsDesk, OpsDraftResult } from '../types'
import type { OpsQueueItem } from '@/types'
import { ageDays, isOlderThanDays, truncate } from '../utils'
import { getActiveSnoozeKeys, notifyAndLogReminder, saveOpsEmailDraft, snoozeId } from '../store'

const DESK = 'comms' as const
const UNREAD_AGE_DAYS = 2

async function listTriage(): Promise<OpsQueueItem[]> {
  const snoozed = await getActiveSnoozeKeys()
  const db = getAdminDb()
  const items: OpsQueueItem[] = []

  const unread = await db.collection('inboundEmails').where('isRead', '==', false).limit(100).get()
  for (const doc of unread.docs) {
    const id = `inbox:${doc.id}`
    if (snoozed.has(snoozeId(DESK, id))) continue
    const d = doc.data()
    items.push({
      id,
      desk: DESK,
      kind: 'triage',
      title: d.subject || '(No subject)',
      summary: truncate(`${d.fromName || d.from || ''} — ${d.body || ''}`.trim()),
      status: 'unread',
      ageDays: ageDays(d.createdAt),
      suggestedAction: 'Read and reply (AI draft available)',
      href: '/dashboard/admin/inbox',
      canDraft: true,
      meta: { source: 'inboundEmails', docId: doc.id },
    })
  }

  let contactSnap
  try {
    contactSnap = await db.collection('contacts').orderBy('createdAt', 'desc').limit(50).get()
  } catch {
    contactSnap = await db.collection('contacts').limit(50).get()
  }
  for (const doc of contactSnap.docs) {
    const id = `contact:${doc.id}`
    if (snoozed.has(snoozeId(DESK, id))) continue
    const d = doc.data()
    const draft = await db.collection('emailDrafts').doc(`contact_${doc.id}`).get()
    if (draft.exists) continue
    items.push({
      id,
      desk: DESK,
      kind: 'triage',
      title: `Contact: ${d.name || d.email || doc.id}`,
      summary: truncate(String(d.message || d.subject || '')),
      status: 'no_draft',
      ageDays: ageDays(d.createdAt),
      suggestedAction: 'Generate contact reply draft',
      href: '/dashboard/admin/contacts',
      canDraft: Boolean(d.email),
      meta: { source: 'contacts', docId: doc.id },
    })
  }

  return items.sort((a, b) => b.ageDays - a.ageDays)
}

async function listReminders(): Promise<OpsQueueItem[]> {
  const snoozed = await getActiveSnoozeKeys()
  const now = new Date()
  const unread = await getAdminDb()
    .collection('inboundEmails')
    .where('isRead', '==', false)
    .limit(100)
    .get()

  const items: OpsQueueItem[] = []
  for (const doc of unread.docs) {
    if (!isOlderThanDays(doc.data().createdAt, UNREAD_AGE_DAYS, now)) continue
    const id = `inbox:${doc.id}`
    if (snoozed.has(snoozeId(DESK, id))) continue
    const d = doc.data()
    items.push({
      id,
      desk: DESK,
      kind: 'reminder',
      title: `Unread: ${d.subject || '(No subject)'}`,
      summary: truncate(String(d.from || '')),
      status: 'unread',
      ageDays: ageDays(d.createdAt, now),
      suggestedAction: 'Reply or mark read',
      href: '/dashboard/admin/inbox',
      canDraft: true,
      meta: { source: 'inboundEmails', docId: doc.id },
    })
  }
  return items
}

async function suggestDraft(refId: string, adminUid: string): Promise<OpsDraftResult> {
  const [kind, docId] = refId.split(':')
  if (!docId) return { success: false, error: 'Invalid comms ref id' }

  if (kind === 'inbox') {
    const snap = await getAdminDb().collection('inboundEmails').doc(docId).get()
    if (!snap.exists) return { success: false, error: 'Inbound email not found' }
    const d = snap.data()!
    const result = await generateEmailReply({
      fromEmail: String(d.from || ''),
      fromName: d.fromName ? String(d.fromName) : undefined,
      subject: String(d.subject || '(No Subject)'),
      incomingBody: String(d.body || d.html || ''),
    })
    if (!result.success || !result.bodyHtml) {
      return { success: false, error: result.error || 'Draft failed' }
    }
    const subject = `Re: ${d.subject || '(No Subject)'}`
    const draftId = await saveOpsEmailDraft({
      context: 'contact',
      targetId: `inbox_${docId}`,
      recipientEmail: String(d.from || ''),
      recipientName: String(d.fromName || d.from || ''),
      subject,
      body: result.bodyHtml,
      createdBy: adminUid,
    })
    return {
      success: true,
      subject,
      bodyHtml: result.bodyHtml,
      recipientEmail: String(d.from || ''),
      recipientName: String(d.fromName || d.from || ''),
      draftId,
      context: 'contact',
      message: 'Reply draft saved. Open Inbox/Compose to send.',
    }
  }

  if (kind === 'contact') {
    const snap = await getAdminDb().collection('contacts').doc(docId).get()
    if (!snap.exists) return { success: false, error: 'Contact not found' }
    const d = snap.data()!
    if (!d.email) return { success: false, error: 'Contact has no email' }
    const result = await generateEmailReply({
      fromEmail: String(d.email),
      fromName: String(d.name || ''),
      subject: String(d.subject || 'Contact form message'),
      incomingBody: String(d.message || ''),
      instructions: 'Reply to this website contact form message as Transform Zimbabwe outreach.',
    })
    if (!result.success || !result.bodyHtml) {
      return { success: false, error: result.error || 'Draft failed' }
    }
    const subject = `Re: ${d.subject || 'Your message to Transform Zimbabwe'}`
    const draftId = await saveOpsEmailDraft({
      context: 'contact',
      targetId: docId,
      recipientEmail: String(d.email),
      recipientName: String(d.name || ''),
      subject,
      body: result.bodyHtml,
      createdBy: adminUid,
    })
    return {
      success: true,
      subject,
      bodyHtml: result.bodyHtml,
      recipientEmail: String(d.email),
      recipientName: String(d.name || ''),
      draftId,
      context: 'contact',
    }
  }

  return { success: false, error: 'Draft not supported for this comms item' }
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
      title: `[Comms] ${item.title}`,
      message: item.summary || item.suggestedAction,
      link: item.href,
    })
    if (ok) notified += 1
    else skipped += 1
  }
  return { notified, skipped }
}

export const commsDesk: OpsDesk = {
  id: DESK,
  label: 'Comms',
  listTriage,
  listReminders,
  suggestDraft,
  runReminders,
}
