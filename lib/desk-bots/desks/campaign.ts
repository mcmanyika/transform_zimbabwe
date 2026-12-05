import { getAdminDb } from '@/lib/firebase/admin'
import { generateEmailReply } from '@/lib/email-reply-ai'
import type { OpsDesk, OpsDraftResult } from '../types'
import type { OpsQueueItem } from '@/types'
import { ageDays, daysUntil, toJsDate, truncate } from '../utils'
import { getActiveSnoozeKeys, notifyAndLogReminder, saveOpsEmailDraft, snoozeId } from '../store'

const DESK = 'campaign' as const
const DEADLINE_WINDOW_DAYS = 7

async function listTriage(): Promise<OpsQueueItem[]> {
  const snoozed = await getActiveSnoozeKeys()
  const db = getAdminDb()
  const items: OpsQueueItem[] = []

  const petitions = await db.collection('petitions').limit(100).get()
  for (const doc of petitions.docs) {
    const d = doc.data()
    if (d.isPublished) continue
    const id = `petition:${doc.id}`
    if (snoozed.has(snoozeId(DESK, id))) continue
    items.push({
      id,
      desk: DESK,
      kind: 'triage',
      title: d.title || 'Unpublished petition',
      summary: truncate(String(d.description || 'Needs publish review')),
      status: 'unpublished',
      ageDays: ageDays(d.updatedAt || d.createdAt),
      suggestedAction: 'Review and publish petition',
      href: '/dashboard/admin/petitions',
      canDraft: true,
      meta: { source: 'petitions', docId: doc.id },
    })
  }

  const surveys = await db.collection('surveys').where('status', '==', 'draft').limit(100).get()
  for (const doc of surveys.docs) {
    const id = `survey:${doc.id}`
    if (snoozed.has(snoozeId(DESK, id))) continue
    const d = doc.data()
    items.push({
      id,
      desk: DESK,
      kind: 'triage',
      title: d.title || 'Draft survey',
      summary: 'Survey still in draft',
      status: 'draft',
      ageDays: ageDays(d.updatedAt || d.createdAt),
      suggestedAction: 'Activate or archive survey',
      href: '/dashboard/admin/surveys',
      canDraft: false,
      meta: { source: 'surveys', docId: doc.id },
    })
  }

  const hearings = await db.collection('publicHearings').limit(100).get()
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  for (const doc of hearings.docs) {
    const d = doc.data()
    const scheduled = toJsDate(d.scheduledDate)
    if (!scheduled) continue
    const day = new Date(scheduled)
    day.setHours(0, 0, 0, 0)
    const isPast = day.getTime() < today.getTime()
    const isToday = day.getTime() === today.getTime()
    let needsFlip = false
    if (isToday && d.status !== 'today' && d.status !== 'completed' && d.status !== 'cancelled') needsFlip = true
    if (isPast && d.status !== 'completed' && d.status !== 'cancelled' && d.status !== 'rescheduled') needsFlip = true
    if (!needsFlip) continue
    const id = `hearing:${doc.id}`
    if (snoozed.has(snoozeId(DESK, id))) continue
    items.push({
      id,
      desk: DESK,
      kind: 'triage',
      title: d.title || 'Public hearing',
      summary: `Status "${d.status}" may need update for scheduled date`,
      status: d.status,
      ageDays: ageDays(d.scheduledDate),
      suggestedAction: 'Update hearing status',
      href: '/dashboard/admin/public-hearings',
      canDraft: false,
      meta: { source: 'publicHearings', docId: doc.id },
    })
  }

  return items.sort((a, b) => b.ageDays - a.ageDays)
}

async function listReminders(): Promise<OpsQueueItem[]> {
  const snoozed = await getActiveSnoozeKeys()
  const items: OpsQueueItem[] = []
  const db = getAdminDb()

  const petitions = await db.collection('petitions').where('isActive', '==', true).limit(100).get()
  for (const doc of petitions.docs) {
    const d = doc.data()
    const until = daysUntil(d.expiresAt)
    if (until == null || until < 0 || until > DEADLINE_WINDOW_DAYS) continue
    const id = `petition-exp:${doc.id}`
    if (snoozed.has(snoozeId(DESK, id))) continue
    items.push({
      id,
      desk: DESK,
      kind: 'reminder',
      title: `Petition expiring: ${d.title || doc.id}`,
      summary: `Expires in ${until} day(s)`,
      status: 'expiring',
      ageDays: Math.max(0, DEADLINE_WINDOW_DAYS - until),
      suggestedAction: 'Extend deadline or run follow-up campaign',
      href: '/dashboard/admin/petitions',
      canDraft: true,
      meta: { source: 'petitions', docId: doc.id },
    })
  }

  const surveys = await db.collection('surveys').where('status', '==', 'active').limit(100).get()
  for (const doc of surveys.docs) {
    const d = doc.data()
    const until = daysUntil(d.deadline || d.closesAt || d.endDate)
    if (until == null || until < 0 || until > DEADLINE_WINDOW_DAYS) continue
    const id = `survey-deadline:${doc.id}`
    if (snoozed.has(snoozeId(DESK, id))) continue
    items.push({
      id,
      desk: DESK,
      kind: 'reminder',
      title: `Survey deadline: ${d.title || doc.id}`,
      summary: `Closes in ${until} day(s)`,
      status: 'active',
      ageDays: Math.max(0, DEADLINE_WINDOW_DAYS - until),
      suggestedAction: 'Promote survey or close',
      href: '/dashboard/admin/surveys',
      canDraft: false,
      meta: { source: 'surveys', docId: doc.id },
    })
  }

  const hearings = await db.collection('publicHearings').where('status', '==', 'upcoming').limit(100).get()
  for (const doc of hearings.docs) {
    const d = doc.data()
    const until = daysUntil(d.scheduledDate)
    if (until == null || until < 0 || until > DEADLINE_WINDOW_DAYS) continue
    const id = `hearing-soon:${doc.id}`
    if (snoozed.has(snoozeId(DESK, id))) continue
    items.push({
      id,
      desk: DESK,
      kind: 'reminder',
      title: `Hearing soon: ${d.title || doc.id}`,
      summary: `Scheduled in ${until} day(s) — ${d.venue || d.province || ''}`,
      status: d.status,
      ageDays: Math.max(0, DEADLINE_WINDOW_DAYS - until),
      suggestedAction: 'Confirm logistics / announce',
      href: '/dashboard/admin/public-hearings',
      canDraft: false,
      meta: { source: 'publicHearings', docId: doc.id },
    })
  }

  return items
}

async function suggestDraft(refId: string, adminUid: string): Promise<OpsDraftResult> {
  const [kind, docId] = refId.split(':')
  if (!docId || (kind !== 'petition' && kind !== 'petition-exp')) {
    return { success: false, error: 'Draft only supported for petitions' }
  }
  const snap = await getAdminDb().collection('petitions').doc(docId).get()
  if (!snap.exists) return { success: false, error: 'Petition not found' }
  const d = snap.data()!
  const result = await generateEmailReply({
    fromEmail: 'supporter@example.com',
    fromName: 'Petition supporter',
    subject: `Petition follow-up: ${d.title}`,
    incomingBody: String(d.description || d.title || ''),
    instructions:
      'Draft a petition follow-up email encouraging supporters to share the petition. Keep non-partisan civic tone for Transform Zimbabwe. Do not invent signature counts.',
  })
  if (!result.success || !result.bodyHtml) {
    return { success: false, error: result.error || 'Draft failed' }
  }
  const subject = `Support this petition: ${d.title || 'Transform Zimbabwe'}`
  const draftId = await saveOpsEmailDraft({
    context: 'petition',
    targetId: docId,
    recipientEmail: '',
    recipientName: 'Petition signers',
    subject,
    body: result.bodyHtml,
    createdBy: adminUid,
  })
  return {
    success: true,
    subject,
    bodyHtml: result.bodyHtml,
    recipientName: 'Petition signers',
    draftId,
    context: 'petition',
    message: 'Petition follow-up draft saved. Use Email Compose to load signers and send.',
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
      title: `[Campaign] ${item.title}`,
      message: item.summary || item.suggestedAction,
      link: item.href,
    })
    if (ok) notified += 1
    else skipped += 1
  }
  return { notified, skipped }
}

export const campaignDesk: OpsDesk = {
  id: DESK,
  label: 'Campaign',
  listTriage,
  listReminders,
  suggestDraft,
  runReminders,
}
