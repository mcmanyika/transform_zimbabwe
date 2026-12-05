import type { OpsDesk, OpsDeskId } from './types'
import { civicDesk } from './desks/civic'
import { membershipDesk } from './desks/membership'
import { volunteerDesk } from './desks/volunteer'
import { commsDesk } from './desks/comms'
import { campaignDesk } from './desks/campaign'
import { partyDesk } from './desks/party'
import { contentDesk } from './desks/content'
import type { OpsDeskSummary, OpsQueueItem } from '@/types'

export const DESK_BOTS: OpsDesk[] = [
  civicDesk,
  membershipDesk,
  volunteerDesk,
  commsDesk,
  campaignDesk,
  partyDesk,
  contentDesk,
]

export function getDesk(id: string): OpsDesk | undefined {
  return DESK_BOTS.find((d) => d.id === id)
}

export function isOpsDeskId(value: string): value is OpsDeskId {
  return DESK_BOTS.some((d) => d.id === value)
}

export async function getOpsQueue(input: {
  desk?: OpsDeskId
  kind?: 'triage' | 'reminder' | 'all'
  limit?: number
}): Promise<{ summaries: OpsDeskSummary[]; items: OpsQueueItem[] }> {
  const kind = input.kind || 'all'
  const limit = input.limit && input.limit > 0 ? Math.min(input.limit, 200) : 80

  const summaries: OpsDeskSummary[] = []
  const items: OpsQueueItem[] = []

  for (const desk of DESK_BOTS) {
    const [triage, reminders] = await Promise.all([desk.listTriage(), desk.listReminders()])
    summaries.push({
      desk: desk.id,
      label: desk.label,
      triageCount: triage.length,
      reminderCount: reminders.length,
    })

    if (input.desk && desk.id !== input.desk) continue
    if (kind === 'triage' || kind === 'all') items.push(...triage)
    if (kind === 'reminder' || kind === 'all') items.push(...reminders)
  }

  items.sort((a, b) => b.ageDays - a.ageDays)
  return { summaries, items: items.slice(0, limit) }
}

export async function runAllDeskReminders(): Promise<{
  desks: Array<{ desk: OpsDeskId; notified: number; skipped: number; error?: string }>
  notified: number
  skipped: number
}> {
  const desks: Array<{ desk: OpsDeskId; notified: number; skipped: number; error?: string }> = []
  let notified = 0
  let skipped = 0

  for (const desk of DESK_BOTS) {
    try {
      const result = await desk.runReminders()
      desks.push({ desk: desk.id, ...result })
      notified += result.notified
      skipped += result.skipped
    } catch (error: any) {
      desks.push({
        desk: desk.id,
        notified: 0,
        skipped: 0,
        error: error?.message || 'Reminder run failed',
      })
    }
  }

  return { desks, notified, skipped }
}
