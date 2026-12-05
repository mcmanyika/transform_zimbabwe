import { FieldValue } from 'firebase-admin/firestore'
import { getAdminDb } from '@/lib/firebase/admin'
import type { OpsDeskId } from '@/types'
import { toJsDate } from './utils'

export function snoozeId(desk: OpsDeskId, refId: string): string {
  return `${desk}_${refId}`
}

export async function getActiveSnoozeKeys(): Promise<Set<string>> {
  const now = new Date()
  const snap = await getAdminDb().collection('opsSnoozes').get()
  const active = new Set<string>()
  for (const doc of snap.docs) {
    const until = toJsDate(doc.data().until)
    if (until && until.getTime() > now.getTime()) {
      active.add(doc.id)
    }
  }
  return active
}

export async function setSnooze(input: {
  desk: OpsDeskId
  refId: string
  days?: number
  createdBy: string
}): Promise<{ id: string; until: string }> {
  const days = input.days && input.days > 0 ? input.days : 3
  const until = new Date()
  until.setDate(until.getDate() + days)
  const id = snoozeId(input.desk, input.refId)
  await getAdminDb()
    .collection('opsSnoozes')
    .doc(id)
    .set(
      {
        desk: input.desk,
        refId: input.refId,
        until,
        createdBy: input.createdBy,
        createdAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    )
  return { id, until: until.toISOString() }
}

export async function hasRecentReminder(
  desk: OpsDeskId,
  refId: string,
  withinDays = 1
): Promise<boolean> {
  const since = new Date()
  since.setDate(since.getDate() - withinDays)
  const snap = await getAdminDb()
    .collection('opsReminderLogs')
    .where('desk', '==', desk)
    .where('refId', '==', refId)
    .limit(20)
    .get()

  return snap.docs.some((doc: { data: () => Record<string, unknown> }) => {
    const created = toJsDate(doc.data().createdAt)
    return created != null && created.getTime() >= since.getTime()
  })
}

export async function writeReminderLog(input: {
  desk: OpsDeskId
  refId: string
  kind: string
  title: string
  link: string
}): Promise<string> {
  const ref = getAdminDb().collection('opsReminderLogs').doc()
  await ref.set({
    desk: input.desk,
    refId: input.refId,
    kind: input.kind,
    title: input.title,
    link: input.link,
    createdAt: FieldValue.serverTimestamp(),
  })
  return ref.id
}

export async function createAdminOpsNotification(input: {
  type: 'ops_reminder' | 'ops_triage'
  title: string
  message: string
  link: string
}): Promise<string> {
  const ref = getAdminDb().collection('notifications').doc()
  await ref.set({
    id: ref.id,
    type: input.type,
    title: input.title,
    message: input.message,
    link: input.link,
    read: false,
    readBy: [],
    audience: 'admin',
    createdAt: FieldValue.serverTimestamp(),
  })
  return ref.id
}

export async function saveOpsEmailDraft(input: {
  context: string
  targetId: string
  recipientEmail: string
  recipientName: string
  subject: string
  body: string
  createdBy: string
}): Promise<string> {
  const draftId = `${input.context}_${input.targetId}`
  await getAdminDb()
    .collection('emailDrafts')
    .doc(draftId)
    .set(
      {
        context: input.context,
        targetId: input.targetId,
        recipientEmail: input.recipientEmail,
        recipientName: input.recipientName,
        subject: input.subject,
        body: input.body,
        createdBy: input.createdBy,
        updatedAt: FieldValue.serverTimestamp(),
        createdAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    )
  return draftId
}

export async function notifyAndLogReminder(input: {
  desk: OpsDeskId
  refId: string
  kind: string
  title: string
  message: string
  link: string
}): Promise<boolean> {
  if (await hasRecentReminder(input.desk, input.refId)) {
    return false
  }
  await createAdminOpsNotification({
    type: 'ops_reminder',
    title: input.title,
    message: input.message,
    link: input.link,
  })
  await writeReminderLog({
    desk: input.desk,
    refId: input.refId,
    kind: input.kind,
    title: input.title,
    link: input.link,
  })
  return true
}
