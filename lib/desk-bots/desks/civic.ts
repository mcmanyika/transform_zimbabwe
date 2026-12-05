import { getAdminDb } from '@/lib/firebase/admin'
import { generateEmailReply } from '@/lib/email-reply-ai'
import type { OpsDesk, OpsDraftResult } from '../types'
import type { OpsQueueItem } from '@/types'
import { ageDays, isOlderThanDays, truncate } from '../utils'
import { getActiveSnoozeKeys, notifyAndLogReminder, saveOpsEmailDraft, snoozeId } from '../store'

const DESK = 'civic' as const
const AGED_DAYS = 3

async function listTriage(): Promise<OpsQueueItem[]> {
  const snoozed = await getActiveSnoozeKeys()
  const db = getAdminDb()
  const items: OpsQueueItem[] = []

  const [drafts, submissions, incidents, cases] = await Promise.all([
    db.collection('newsMonitorDrafts').where('reviewStatus', '==', 'pending').limit(100).get(),
    db.collection('raiseIssueSubmissions').where('status', '==', 'new').limit(100).get(),
    db.collection('incidentReports').where('status', '==', 'new').limit(100).get(),
    db.collection('issueCases').where('status', 'in', ['open', 'contacting', 'awaiting_response']).limit(100).get(),
  ])

  for (const doc of drafts.docs) {
    const id = `draft:${doc.id}`
    if (snoozed.has(snoozeId(DESK, id))) continue
    const d = doc.data()
    items.push({
      id,
      desk: DESK,
      kind: 'triage',
      title: d.title || 'News draft',
      summary: truncate(String(d.summary || d.publisherName || '')),
      status: d.reviewStatus,
      ageDays: ageDays(d.createdAt),
      suggestedAction: 'Review news draft / create case',
      href: `/dashboard/admin/raise-issue/news-monitor/${doc.id}`,
      canDraft: false,
      meta: { source: 'newsMonitorDrafts', docId: doc.id },
    })
  }

  for (const doc of submissions.docs) {
    const id = `submission:${doc.id}`
    if (snoozed.has(snoozeId(DESK, id))) continue
    const d = doc.data()
    items.push({
      id,
      desk: DESK,
      kind: 'triage',
      title: `Resident: ${d.category || 'issue'}`,
      summary: truncate(String(d.summary || '')),
      status: d.status,
      ageDays: ageDays(d.createdAt),
      suggestedAction: 'Link or create case',
      href: '/dashboard/admin/raise-issue/cases',
      canDraft: Boolean(d.contactEmail),
      meta: { source: 'raiseIssueSubmissions', docId: doc.id },
    })
  }

  for (const doc of incidents.docs) {
    const id = `incident:${doc.id}`
    if (snoozed.has(snoozeId(DESK, id))) continue
    const d = doc.data()
    items.push({
      id,
      desk: DESK,
      kind: 'triage',
      title: d.description ? truncate(String(d.description), 80) : 'Incident report',
      summary: truncate(`${d.reporterPhone || d.phone || ''} ${d.location || ''}`.trim() || 'WhatsApp incident'),
      status: d.status,
      ageDays: ageDays(d.createdAt),
      suggestedAction: 'Review incident report',
      href: '/dashboard/admin/incident-reports',
      canDraft: false,
      meta: { source: 'incidentReports', docId: doc.id },
    })
  }

  for (const doc of cases.docs) {
    const id = `case:${doc.id}`
    if (snoozed.has(snoozeId(DESK, id))) continue
    const d = doc.data()
    items.push({
      id,
      desk: DESK,
      kind: 'triage',
      title: d.title || 'Issue case',
      summary: truncate(String(d.summary || '')),
      status: d.status,
      ageDays: ageDays(d.updatedAt || d.createdAt),
      suggestedAction: 'Update case / set follow-up',
      href: `/dashboard/admin/raise-issue/cases/${doc.id}`,
      canDraft: true,
      meta: { source: 'issueCases', docId: doc.id },
    })
  }

  return items.sort((a, b) => b.ageDays - a.ageDays)
}

async function listReminders(): Promise<OpsQueueItem[]> {
  const snoozed = await getActiveSnoozeKeys()
  const db = getAdminDb()
  const now = new Date()
  const items: OpsQueueItem[] = []

  const cases = await db
    .collection('issueCases')
    .where('status', 'in', ['open', 'contacting', 'awaiting_response'])
    .limit(150)
    .get()

  for (const doc of cases.docs) {
    const id = `case:${doc.id}`
    if (snoozed.has(snoozeId(DESK, id))) continue
    const d = doc.data()
    const followUp = d.nextFollowUpAt ? new Date(String(d.nextFollowUpAt)) : null
    const overdueFollowUp = followUp && !Number.isNaN(followUp.getTime()) && followUp.getTime() <= now.getTime()
    if (!overdueFollowUp) continue
    items.push({
      id,
      desk: DESK,
      kind: 'reminder',
      title: d.title || 'Case follow-up due',
      summary: `Follow-up was due ${String(d.nextFollowUpAt)}`,
      status: d.status,
      ageDays: ageDays(d.nextFollowUpAt),
      suggestedAction: 'Contact authority / log update',
      href: `/dashboard/admin/raise-issue/cases/${doc.id}`,
      canDraft: true,
      meta: { source: 'issueCases', docId: doc.id },
    })
  }

  const [submissions, incidents] = await Promise.all([
    db.collection('raiseIssueSubmissions').where('status', '==', 'new').limit(100).get(),
    db.collection('incidentReports').where('status', '==', 'new').limit(100).get(),
  ])

  for (const doc of submissions.docs) {
    if (!isOlderThanDays(doc.data().createdAt, AGED_DAYS, now)) continue
    const id = `submission:${doc.id}`
    if (snoozed.has(snoozeId(DESK, id))) continue
    const d = doc.data()
    items.push({
      id,
      desk: DESK,
      kind: 'reminder',
      title: `Aged resident submission (${d.category || 'issue'})`,
      summary: truncate(String(d.summary || '')),
      status: d.status,
      ageDays: ageDays(d.createdAt, now),
      suggestedAction: 'Triage or dismiss submission',
      href: '/dashboard/admin/raise-issue/cases',
      canDraft: Boolean(d.contactEmail),
      meta: { source: 'raiseIssueSubmissions', docId: doc.id },
    })
  }

  for (const doc of incidents.docs) {
    if (!isOlderThanDays(doc.data().createdAt, AGED_DAYS, now)) continue
    const id = `incident:${doc.id}`
    if (snoozed.has(snoozeId(DESK, id))) continue
    const d = doc.data()
    items.push({
      id,
      desk: DESK,
      kind: 'reminder',
      title: 'Aged incident report',
      summary: truncate(String(d.description || '')),
      status: d.status,
      ageDays: ageDays(d.createdAt, now),
      suggestedAction: 'Review or archive incident',
      href: '/dashboard/admin/incident-reports',
      canDraft: false,
      meta: { source: 'incidentReports', docId: doc.id },
    })
  }

  return items
}

async function suggestDraft(refId: string, adminUid: string): Promise<OpsDraftResult> {
  const [kind, docId] = refId.split(':')
  if (!docId) return { success: false, error: 'Invalid civic ref id' }

  if (kind === 'case') {
    const snap = await getAdminDb().collection('issueCases').doc(docId).get()
    if (!snap.exists) return { success: false, error: 'Case not found' }
    const d = snap.data()!
    const authority = d.responsibleAuthority || d.suggestedAuthority || 'the responsible authority'
    const result = await generateEmailReply({
      fromEmail: 'authority@example.com',
      fromName: String(authority),
      subject: `Follow-up: ${d.title || 'service issue'}`,
      incomingBody: [
        `Case: ${d.title}`,
        `Summary: ${d.summary}`,
        `Category: ${d.category}`,
        `Locality: ${d.locality || 'n/a'} / ${d.district || 'n/a'} / ${d.province || 'n/a'}`,
        `Status: ${d.status}`,
        `Authority note: ${d.authorityResponse || d.authorityReference || 'none yet'}`,
      ].join('\n'),
      instructions:
        'Draft a professional outreach email FROM Transform Zimbabwe TO the responsible authority requesting an update on this community service issue. Keep factual, respectful, and cite only details provided. Output HTML <p> paragraphs only.',
      replyAsName: 'Transform Zimbabwe Civic Desk',
    })
    if (!result.success || !result.bodyHtml) {
      return { success: false, error: result.error || 'Draft failed' }
    }
    const subject = `Follow-up request: ${d.title || 'community service issue'}`
    const draftId = await saveOpsEmailDraft({
      context: 'raise_issue',
      targetId: docId,
      recipientEmail: '',
      recipientName: String(authority),
      subject,
      body: result.bodyHtml,
      createdBy: adminUid,
    })
    return {
      success: true,
      subject,
      bodyHtml: result.bodyHtml,
      recipientName: String(authority),
      draftId,
      context: 'raise_issue',
      message: 'Authority outreach draft saved. Review before sending.',
    }
  }

  if (kind === 'submission') {
    const snap = await getAdminDb().collection('raiseIssueSubmissions').doc(docId).get()
    if (!snap.exists) return { success: false, error: 'Submission not found' }
    const d = snap.data()!
    if (!d.contactEmail) return { success: false, error: 'No contact email on submission' }
    const result = await generateEmailReply({
      fromEmail: String(d.contactEmail),
      fromName: String(d.contactName || 'Resident'),
      subject: 'Your Raise an Issue submission',
      incomingBody: String(d.summary || ''),
      instructions:
        'Acknowledge their service-issue report, confirm Transform Zimbabwe received it, and say staff are reviewing. Do not promise outcomes. Ask one clarifying question if details are thin.',
      replyAsName: 'Transform Zimbabwe Civic Desk',
    })
    if (!result.success || !result.bodyHtml) {
      return { success: false, error: result.error || 'Draft failed' }
    }
    const subject = 'We received your Raise an Issue report'
    const draftId = await saveOpsEmailDraft({
      context: 'raise_issue',
      targetId: docId,
      recipientEmail: String(d.contactEmail),
      recipientName: String(d.contactName || 'Resident'),
      subject,
      body: result.bodyHtml,
      createdBy: adminUid,
    })
    return {
      success: true,
      subject,
      bodyHtml: result.bodyHtml,
      recipientEmail: String(d.contactEmail),
      recipientName: String(d.contactName || 'Resident'),
      draftId,
      context: 'raise_issue',
    }
  }

  return { success: false, error: 'Draft not supported for this civic item' }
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
      title: `[Civic] ${item.title}`,
      message: item.summary || item.suggestedAction,
      link: item.href,
    })
    if (ok) notified += 1
    else skipped += 1
  }
  return { notified, skipped }
}

export const civicDesk: OpsDesk = {
  id: DESK,
  label: 'Civic',
  listTriage,
  listReminders,
  suggestDraft,
  runReminders,
}
