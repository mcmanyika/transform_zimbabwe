import { getAdminDb } from '@/lib/firebase/admin'
import { generateEmailReply } from '@/lib/email-reply-ai'
import type { OpsDesk, OpsDraftResult } from '../types'
import type { OpsQueueItem } from '@/types'
import { ageDays, isOlderThanDays, truncate, toJsDate } from '../utils'
import { getActiveSnoozeKeys, notifyAndLogReminder, saveOpsEmailDraft, snoozeId } from '../store'

const DESK = 'volunteer' as const
const STALE_DAYS = 3

async function listTriage(): Promise<OpsQueueItem[]> {
  const snoozed = await getActiveSnoozeKeys()
  const db = getAdminDb()
  const items: OpsQueueItem[] = []

  const pending = await db.collection('volunteers').where('status', '==', 'pending').limit(100).get()
  for (const doc of pending.docs) {
    const id = `volunteer:${doc.id}`
    if (snoozed.has(snoozeId(DESK, id))) continue
    const d = doc.data()
    items.push({
      id,
      desk: DESK,
      kind: 'triage',
      title: d.name || 'Volunteer applicant',
      summary: truncate(`${d.email || ''} — ${d.motivation || d.availability || ''}`),
      status: d.status,
      ageDays: ageDays(d.createdAt),
      suggestedAction: d.emailedAt ? 'Review volunteer application' : 'Review + draft reply',
      href: '/dashboard/admin/volunteers',
      canDraft: Boolean(d.email),
      meta: { source: 'volunteers', docId: doc.id },
    })
  }

  const submissions = await db
    .collection('youthMissionSubmissions')
    .where('status', '==', 'submitted')
    .limit(100)
    .get()
  for (const doc of submissions.docs) {
    const id = `youth:${doc.id}`
    if (snoozed.has(snoozeId(DESK, id))) continue
    const d = doc.data()
    items.push({
      id,
      desk: DESK,
      kind: 'triage',
      title: `Youth mission submission`,
      summary: truncate(String(d.notes || d.missionId || doc.id)),
      status: d.status,
      ageDays: ageDays(d.submittedAt || d.createdAt),
      suggestedAction: 'Approve or reject youth mission proof',
      href: '/dashboard/admin/youth-missions',
      canDraft: false,
      meta: { source: 'youthMissionSubmissions', docId: doc.id, missionId: d.missionId || null },
    })
  }

  return items.sort((a, b) => b.ageDays - a.ageDays)
}

async function listReminders(): Promise<OpsQueueItem[]> {
  const snoozed = await getActiveSnoozeKeys()
  const now = new Date()
  const items: OpsQueueItem[] = []
  const db = getAdminDb()

  const pending = await db.collection('volunteers').where('status', '==', 'pending').limit(100).get()
  for (const doc of pending.docs) {
    const d = doc.data()
    if (d.emailedAt) continue
    if (!isOlderThanDays(d.createdAt, STALE_DAYS, now)) continue
    const id = `volunteer:${doc.id}`
    if (snoozed.has(snoozeId(DESK, id))) continue
    items.push({
      id,
      desk: DESK,
      kind: 'reminder',
      title: `Volunteer not emailed: ${d.name || doc.id}`,
      summary: 'Pending application without acknowledgement email',
      status: d.status,
      ageDays: ageDays(d.createdAt, now),
      suggestedAction: 'Generate volunteer draft',
      href: '/dashboard/admin/volunteers',
      canDraft: Boolean(d.email),
      meta: { source: 'volunteers', docId: doc.id },
    })
  }

  const missions = await db.collection('youthMissions').where('isActive', '==', true).limit(100).get()
  for (const doc of missions.docs) {
    const d = doc.data()
    const due = toJsDate(d.dueDate)
    if (!due || due.getTime() >= now.getTime()) continue
    const id = `mission:${doc.id}`
    if (snoozed.has(snoozeId(DESK, id))) continue
    items.push({
      id,
      desk: DESK,
      kind: 'reminder',
      title: `Overdue mission: ${d.title || doc.id}`,
      summary: 'Active youth mission past due date',
      status: 'overdue',
      ageDays: ageDays(d.dueDate, now),
      suggestedAction: 'Close, extend, or deactivate mission',
      href: '/dashboard/admin/youth-missions',
      canDraft: false,
      meta: { source: 'youthMissions', docId: doc.id },
    })
  }

  return items
}

async function suggestDraft(refId: string, adminUid: string): Promise<OpsDraftResult> {
  const [kind, docId] = refId.split(':')
  if (kind !== 'volunteer' || !docId) {
    return { success: false, error: 'Draft only supported for volunteer applications' }
  }
  const snap = await getAdminDb().collection('volunteers').doc(docId).get()
  if (!snap.exists) return { success: false, error: 'Volunteer not found' }
  const d = snap.data()!
  if (!d.email) return { success: false, error: 'Volunteer has no email' }

  const result = await generateEmailReply({
    fromEmail: String(d.email),
    fromName: String(d.name || ''),
    subject: 'Volunteer application',
    incomingBody: [
      `Availability: ${d.availability || 'n/a'}`,
      `Skills: ${(d.skills || []).join(', ') || 'n/a'}`,
      `Experience: ${d.experience || 'n/a'}`,
      `Motivation: ${d.motivation || 'n/a'}`,
      `Status: ${d.status}`,
    ].join('\n'),
    instructions:
      'Acknowledge the volunteer application warmly. Confirm it is under review. Do not invent placements or dates.',
  })
  if (!result.success || !result.bodyHtml) {
    return { success: false, error: result.error || 'Draft failed' }
  }
  const subject = 'We received your volunteer application'
  const draftId = await saveOpsEmailDraft({
    context: 'volunteer',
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
    context: 'volunteer',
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
      title: `[Volunteer] ${item.title}`,
      message: item.summary || item.suggestedAction,
      link: item.href,
    })
    if (ok) notified += 1
    else skipped += 1
  }
  return { notified, skipped }
}

export const volunteerDesk: OpsDesk = {
  id: DESK,
  label: 'Volunteer',
  listTriage,
  listReminders,
  suggestDraft,
  runReminders,
}
