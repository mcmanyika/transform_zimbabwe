import { getAdminDb } from '@/lib/firebase/admin'
import type { SurveyAnswer, SurveyQuestion } from '@/types'

export type WhatsAppMode =
  | 'idle'
  | 'awaiting_menu'
  | 'subscribe'
  | 'petition_sign'
  | 'report'
  | 'poll_pick'
  | 'poll_answer'

export type PollPickSession = {
  surveys: Array<{ id: string; title: string }>
}

export type PollAnswerSession = {
  surveyId: string
  title: string
  questions: SurveyQuestion[]
  questionIndex: number
  answers: SurveyAnswer[]
}

export type ReportFieldId = 'location' | 'date' | 'time' | 'description' | 'photo'

export type ReportDraftValues = {
  location?: string
  date?: string
  time?: string
  description?: string
}

export type ReportDraftSession = {
  fieldIndex: number
  values: ReportDraftValues
}

export type WhatsAppSession = {
  phone: string
  mode: WhatsAppMode
  updatedAt: number
  pendingReportId?: string | null
  reportDraft?: ReportDraftSession | null
  pollPick?: PollPickSession | null
  pollAnswer?: PollAnswerSession | null
  history?: Array<{ role: 'user' | 'assistant'; content: string }>
  pollVotedKeys?: string[]
}

const COLLECTION = 'whatsappSessions'
const SESSION_TTL_MS = 1000 * 60 * 60 * 6 // 6 hours

function emptySession(phone: string): WhatsAppSession {
  return {
    phone,
    mode: 'idle',
    updatedAt: Date.now(),
    pendingReportId: null,
    reportDraft: null,
    pollPick: null,
    pollAnswer: null,
    history: [],
    pollVotedKeys: [],
  }
}

export async function getWhatsAppSession(phone: string): Promise<WhatsAppSession> {
  try {
    const db = getAdminDb()
    const snap = await db.collection(COLLECTION).doc(phone).get()
    if (!snap.exists) return emptySession(phone)

    const data = snap.data() || {}
    const updatedAt = typeof data.updatedAt === 'number' ? data.updatedAt : 0
    if (updatedAt && Date.now() - updatedAt > SESSION_TTL_MS) {
      return emptySession(phone)
    }

    return {
      ...emptySession(phone),
      ...data,
      phone,
      mode: (data.mode as WhatsAppMode) || 'idle',
      updatedAt,
    }
  } catch (error) {
    console.error('Failed to load WhatsApp session:', error)
    return emptySession(phone)
  }
}

export async function saveWhatsAppSession(
  phone: string,
  patch: Partial<WhatsAppSession>
): Promise<WhatsAppSession> {
  const current = await getWhatsAppSession(phone)
  const next: WhatsAppSession = {
    ...current,
    ...patch,
    phone,
    updatedAt: Date.now(),
  }

  try {
    const db = getAdminDb()
    await db.collection(COLLECTION).doc(phone).set(next, { merge: true })
  } catch (error) {
    console.error('Failed to save WhatsApp session:', error)
  }

  return next
}

export async function clearWhatsAppInteractiveModes(phone: string): Promise<WhatsAppSession> {
  return saveWhatsAppSession(phone, {
    mode: 'idle',
    pendingReportId: null,
    reportDraft: null,
    pollPick: null,
    pollAnswer: null,
  })
}

export async function markPollVoted(phone: string, surveyId: string): Promise<void> {
  const session = await getWhatsAppSession(phone)
  const key = `${surveyId}:${phone}`
  const keys = new Set(session.pollVotedKeys || [])
  keys.add(key)
  await saveWhatsAppSession(phone, { pollVotedKeys: [...keys] })
}

export function hasPollVoted(session: WhatsAppSession, surveyId: string, phone: string): boolean {
  return (session.pollVotedKeys || []).includes(`${surveyId}:${phone}`)
}
