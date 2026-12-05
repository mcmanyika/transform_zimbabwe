import type { OpsDeskId, OpsQueueItem } from '@/types'

export type { OpsDeskId, OpsQueueItem }

export type OpsDraftResult = {
  success: true
  subject: string
  bodyHtml: string
  recipientEmail?: string
  recipientName?: string
  draftId?: string
  context?: string
  message?: string
} | {
  success: false
  error: string
}

export interface OpsDesk {
  id: OpsDeskId
  label: string
  listTriage: () => Promise<OpsQueueItem[]>
  listReminders: () => Promise<OpsQueueItem[]>
  suggestDraft: (refId: string, adminUid: string) => Promise<OpsDraftResult>
  runReminders: () => Promise<{ notified: number; skipped: number }>
}
