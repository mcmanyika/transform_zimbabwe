import { NextRequest, NextResponse } from 'next/server'
import {
  getPetitions,
  getSurveyById,
  getSurveys,
  hasUserRespondedToSurvey,
  signPetition,
  submitSurveyResponse,
} from '@/lib/firebase/firestore'
import { createNewsletterSubscriptionAdmin, createIncidentReportAdmin, uploadBufferToStorage } from '@/lib/firebase/admin'
import {
  getWhatsAppSession,
  hasPollVoted,
  markPollVoted,
  saveWhatsAppSession,
  type PollAnswerSession,
  type ReportDraftSession,
  type ReportDraftValues,
  type ReportFieldId,
} from '@/lib/whatsapp-session'
import type { Survey, SurveyQuestion } from '@/types'

const VERIFY_TOKEN = process.env.WHATSAPP_VERIFY_TOKEN
const WHATSAPP_TOKEN = process.env.WHATSAPP_TOKEN
const PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_NUMBER_ID
const MAX_IMAGE_BYTES = 15 * 1024 * 1024

const MENU_IDS = {
  REPORT: 'MENU_REPORT',
  SIGN: 'MENU_SIGN',
  SUBSCRIBE: 'MENU_SUBSCRIBE',
  POLLS: 'MENU_POLLS',
  BACK: 'MENU_BACK',
} as const

const MENU_ID_SET = new Set<string>(Object.values(MENU_IDS))

const POLL_YES_NO_IDS = {
  YES: 'YN_YES',
  NO: 'YN_NO',
} as const

const REPORT_PHOTO_IDS = {
  SKIP: 'REPORT_SKIP_PHOTO',
} as const

type ReportFormField = {
  id: ReportFieldId
  label: string
  type: 'text' | 'photo'
  required: boolean
  hint: string
  example?: string
}

const REPORT_FORM_FIELDS: ReportFormField[] = [
  {
    id: 'location',
    label: 'Location',
    type: 'text',
    required: true,
    hint: 'Where did this happen?',
    example: 'Harare CBD, near Africa Unity Square',
  },
  {
    id: 'date',
    label: 'Date',
    type: 'text',
    required: true,
    hint: 'What date did this happen?',
    example: '9 March 2026',
  },
  {
    id: 'time',
    label: 'Time',
    type: 'text',
    required: false,
    hint: 'What time did this happen? (optional — send SKIP to leave blank)',
    example: 'Around 3:30pm',
  },
  {
    id: 'description',
    label: 'Description',
    type: 'text',
    required: true,
    hint: 'Describe what happened.',
    example: 'Officers blocked peaceful protesters and used tear gas.',
  },
  {
    id: 'photo',
    label: 'Photo evidence',
    type: 'photo',
    required: false,
    hint: 'Send a photo of the incident, or tap Skip if you do not have one.',
  },
]

function isRateRowId(id: string): boolean {
  return id.startsWith('rate:')
}

function isMcRowId(id: string): boolean {
  return id.startsWith('mc:')
}

function parseRateFromRowId(id: string): number | null {
  const n = Number.parseInt(id.replace('rate:', ''), 10)
  return Number.isInteger(n) ? n : null
}

function parseMcIndexFromRowId(id: string): number | null {
  const n = Number.parseInt(id.replace('mc:', ''), 10)
  return Number.isInteger(n) ? n : null
}

async function sendWhatsAppInteractiveMessage(to: string, interactive: any): Promise<boolean> {
  if (!WHATSAPP_TOKEN || !PHONE_NUMBER_ID) {
    console.error('WhatsApp credentials not configured')
    return false
  }

  try {
    const response = await fetch(`https://graph.facebook.com/v18.0/${PHONE_NUMBER_ID}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${WHATSAPP_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to,
        type: 'interactive',
        interactive,
      }),
    })

    const data = await response.json()

    if (!response.ok) {
      console.error('Failed to send WhatsApp interactive message:', {
        friendly: getFriendlyWhatsAppApiError(data),
        code: data?.error?.code,
        type: data?.error?.type,
      })
      return false
    }

    console.log('WhatsApp interactive message sent successfully to:', to)
    return true
  } catch (error) {
    console.error('Error sending WhatsApp interactive message:', error)
    return false
  }
}

async function sendWhatsAppMenuInteractive(from: string): Promise<void> {
  await saveWhatsAppSession(from, {
    mode: 'awaiting_menu',
    pendingReportId: null,
    reportDraft: null,
    pollPick: null,
    pollAnswer: null,
  })
  // Use a list so we can show more than 3 options (WhatsApp button limit is 3).
  await sendWhatsAppInteractiveMessage(from, {
    type: 'list',
    body: { text: 'NCRMAI\n\nChoose an option below:' },
    action: {
      button: 'Open menu',
      sections: [
        {
          title: 'Options',
          rows: [
            {
              id: MENU_IDS.REPORT,
              title: 'Report Violation',
              description: 'Report intimidation or brutality',
            },
            {
              id: MENU_IDS.SIGN,
              title: 'Sign petition',
              description: 'View and sign active petitions',
            },
            {
              id: MENU_IDS.SUBSCRIBE,
              title: 'Email subscribe',
              description: 'Get campaign updates by email',
            },
            {
              id: MENU_IDS.POLLS,
              title: 'Polls',
              description: 'Take part in active polls',
            },
          ],
        },
      ],
    },
  })
}

async function startReportFlow(from: string): Promise<void> {
  const reportDraft: ReportDraftSession = {
    fieldIndex: 0,
    values: {},
  }
  await saveWhatsAppSession(from, {
    mode: 'report',
    pendingReportId: null,
    reportDraft,
    pollPick: null,
    pollAnswer: null,
  })
  await sendWhatsAppMessage(
    from,
    'Report Violation\n\nI will ask a few short questions. Reply with each answer, or send MENU to cancel.'
  )
  await sendReportFieldPrompt(from, reportDraft)
}

async function sendReportFieldPrompt(from: string, draft: ReportDraftSession): Promise<void> {
  const field = REPORT_FORM_FIELDS[draft.fieldIndex]
  if (!field) return

  const step = `Field ${draft.fieldIndex + 1} of ${REPORT_FORM_FIELDS.length}`
  const header = `Report Violation — ${step}\n\n*${field.label}*\n${field.hint}`

  if (field.type === 'photo') {
    await sendWhatsAppInteractiveMessage(from, {
      type: 'button',
      body: {
        text: `${header}\n\nSend an image now, or tap Skip.`.slice(0, 1024),
      },
      action: {
        buttons: [{ type: 'reply', reply: { id: REPORT_PHOTO_IDS.SKIP, title: 'Skip photo' } }],
      },
    })
    return
  }

  const example = field.example ? `\n\nExample: ${field.example}` : ''
  const optional = field.required ? '' : '\n\nOptional: type SKIP to leave blank'
  await sendWhatsAppMessage(from, `${header}${example}${optional}\n\nSend MENU to cancel.`)
}

function formatReportDescription(values: ReportDraftValues): string {
  const lines = [
    values.location ? `Location: ${values.location}` : null,
    values.date ? `Date: ${values.date}` : null,
    values.time ? `Time: ${values.time}` : null,
    values.description ? `Description: ${values.description}` : null,
  ].filter(Boolean)
  return lines.join('\n')
}

async function submitReportDraft(
  from: string,
  draft: ReportDraftSession,
  options?: {
    messageId?: string
    media?: {
      whatsappMediaId?: string
      whatsappMediaUrl?: string
      mediaMimeType?: string
      mediaSha256?: string
      mediaFileSize?: number
      mediaUrl?: string
      storagePath?: string
      caption?: string
      errorMessage?: string
    }
  }
): Promise<string> {
  const values = draft.values
  return createIncidentReportAdmin({
    source: 'whatsapp',
    reporterPhone: from,
    messageId: options?.messageId,
    location: values.location || undefined,
    incidentDate: values.date || undefined,
    incidentTime: values.time || undefined,
    description: formatReportDescription(values) || values.description || undefined,
    caption: options?.media?.caption,
    whatsappMediaId: options?.media?.whatsappMediaId,
    whatsappMediaUrl: options?.media?.whatsappMediaUrl,
    mediaMimeType: options?.media?.mediaMimeType,
    mediaSha256: options?.media?.mediaSha256,
    mediaFileSize: options?.media?.mediaFileSize,
    mediaUrl: options?.media?.mediaUrl,
    storagePath: options?.media?.storagePath,
    errorMessage: options?.media?.errorMessage,
    status: 'new',
  })
}

async function finishReportFlow(from: string, reportId: string): Promise<void> {
  await saveWhatsAppSession(from, {
    mode: 'awaiting_menu',
    pendingReportId: null,
    reportDraft: null,
  })
  await sendWhatsAppMessage(
    from,
    `Thank you. Your incident report has been recorded (Ref: ${reportId}).`
  )
  await sendWhatsAppMenuInteractive(from)
}

async function advanceReportAfterText(
  from: string,
  draft: ReportDraftSession,
  answer: string
): Promise<void> {
  const field = REPORT_FORM_FIELDS[draft.fieldIndex]
  if (!field || field.type !== 'text') {
    await sendReportFieldPrompt(from, draft)
    return
  }

  const upper = answer.trim().toUpperCase()
  const skipping = upper === 'SKIP' || upper === 'N/A' || upper === 'NA'
  if (field.required && (!answer.trim() || skipping)) {
    await sendWhatsAppMessage(
      from,
      `*${field.label}* is required. Please send your answer, or MENU to cancel.`
    )
    return
  }

  const values: ReportDraftValues = { ...draft.values }
  if (!skipping && answer.trim()) {
    if (field.id === 'location') values.location = answer.trim()
    if (field.id === 'date') values.date = answer.trim()
    if (field.id === 'time') values.time = answer.trim()
    if (field.id === 'description') values.description = answer.trim()
  }

  const nextIndex = draft.fieldIndex + 1
  const nextDraft: ReportDraftSession = {
    fieldIndex: nextIndex,
    values,
  }

  if (nextIndex >= REPORT_FORM_FIELDS.length) {
    try {
      const reportId = await submitReportDraft(from, nextDraft)
      await finishReportFlow(from, reportId)
    } catch (err) {
      console.error('Failed to submit report draft:', err)
      await sendWhatsAppMessage(
        from,
        'I could not save your report details right now. Please try again shortly.'
      )
    }
    return
  }

  await saveWhatsAppSession(from, { mode: 'report', reportDraft: nextDraft })
  await sendReportFieldPrompt(from, nextDraft)
}

async function handleReportPhotoSkip(from: string): Promise<void> {
  const session = await getWhatsAppSession(from)
  const draft = session.reportDraft
  if (!draft) {
    await startReportFlow(from)
    return
  }

  const field = REPORT_FORM_FIELDS[draft.fieldIndex]
  if (!field || field.id !== 'photo') {
    await sendReportFieldPrompt(from, draft)
    return
  }

  try {
    const reportId = await submitReportDraft(from, draft)
    await finishReportFlow(from, reportId)
  } catch (err) {
    console.error('Failed to submit report without photo:', err)
    await sendWhatsAppMessage(
      from,
      'I could not save your report details right now. Please try again shortly.'
    )
  }
}

async function handleMenuId(from: string, menuId: string): Promise<boolean> {
  if (menuId === MENU_IDS.REPORT) {
    await startReportFlow(from)
    return true
  }
  if (menuId === MENU_IDS.SIGN) {
    await startPetitionFlow(from)
    return true
  }
  if (menuId === MENU_IDS.SUBSCRIBE) {
    await startSubscribeFlow(from)
    return true
  }
  if (menuId === MENU_IDS.POLLS) {
    await startPollsFlow(from)
    return true
  }
  if (menuId === MENU_IDS.BACK) {
    await sendWhatsAppMenuInteractive(from)
    return true
  }
  return false
}

function whatsappUserId(phone: string): string {
  return `wa:${phone}`
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

function isSurveyOpen(survey: Survey): boolean {
  if (survey.status !== 'active') return false
  if (!survey.isPublic && !survey.allowAnonymous) return false
  if (!survey.questions?.length) return false
  if (survey.deadline) {
    const deadline =
      survey.deadline instanceof Date
        ? survey.deadline
        : new Date((survey.deadline as any)?.toMillis?.() || survey.deadline)
    if (!Number.isNaN(deadline.getTime()) && deadline < new Date()) return false
  }
  return true
}

function formatQuestionPrompt(question: SurveyQuestion, index: number, total: number): string {
  const header = `Question ${index + 1} of ${total}:\n${question.text}`
  const requiredHint = question.required ? '' : '\n(Optional — reply SKIP to skip)'

  if (question.type === 'yes_no') {
    return `${header}\n\n1. Yes\n2. No${requiredHint}\n\nReply with 1 or 2.`
  }

  if (question.type === 'multiple_choice' && question.options?.length) {
    const options = question.options.map((opt, i) => `${i + 1}. ${opt}`).join('\n')
    return `${header}\n\n${options}${requiredHint}\n\nReply with the option number.`
  }

  if (question.type === 'checkbox' && question.options?.length) {
    const options = question.options.map((opt, i) => `${i + 1}. ${opt}`).join('\n')
    return `${header}\n\n${options}${requiredHint}\n\nReply with one or more numbers separated by commas (e.g. 1,3).`
  }

  if (question.type === 'rating') {
    const min = question.minRating ?? 1
    const max = question.maxRating ?? 5
    return `${header}\n\nReply with a number from ${min} to ${max}.${requiredHint}`
  }

  return `${header}\n\nType your answer.${requiredHint}`
}

function parsePollAnswer(
  question: SurveyQuestion,
  raw: string
): { ok: true; value: string | string[] | number } | { ok: false; error: string } {
  const text = raw.trim()
  const upper = text.toUpperCase()

  if (!question.required && (upper === 'SKIP' || upper === 'S')) {
    return { ok: true, value: '' }
  }

  if (question.type === 'yes_no') {
    if (upper === '1' || upper === 'YES' || upper === 'Y') return { ok: true, value: 'Yes' }
    if (upper === '2' || upper === 'NO' || upper === 'N') return { ok: true, value: 'No' }
    return { ok: false, error: 'Please reply with 1 (Yes) or 2 (No).' }
  }

  if (question.type === 'multiple_choice') {
    const options = question.options || []
    const n = Number.parseInt(text, 10)
    if (!Number.isInteger(n) || n < 1 || n > options.length) {
      return { ok: false, error: `Please reply with a number from 1 to ${options.length}.` }
    }
    return { ok: true, value: options[n - 1] }
  }

  if (question.type === 'checkbox') {
    const options = question.options || []
    const parts = text.split(/[,\s]+/).map((p) => p.trim()).filter(Boolean)
    const indexes = parts.map((p) => Number.parseInt(p, 10))
    if (!indexes.length || indexes.some((n) => !Number.isInteger(n) || n < 1 || n > options.length)) {
      return {
        ok: false,
        error: `Please reply with option numbers from 1 to ${options.length}, separated by commas (e.g. 1,3).`,
      }
    }
    const unique = [...new Set(indexes)]
    return { ok: true, value: unique.map((n) => options[n - 1]) }
  }

  if (question.type === 'rating') {
    const min = question.minRating ?? 1
    const max = question.maxRating ?? 5
    const n = Number.parseInt(text, 10)
    if (!Number.isInteger(n) || n < min || n > max) {
      return { ok: false, error: `Please reply with a number from ${min} to ${max}.` }
    }
    return { ok: true, value: n }
  }

  if (!text) {
    return { ok: false, error: 'Please type your answer.' }
  }

  return { ok: true, value: text }
}

async function handlePetitionSignature(from: string, trimmedText: string): Promise<boolean> {
  const signPayload = parseSignCommand(trimmedText)
  if (!signPayload) return false

  if (!signPayload.name || !signPayload.email || !signPayload.email.includes('@')) {
    await sendWhatsAppMessage(
      from,
      'Invalid sign format.\n\nUse:\nYour Full Name,your@email.com\n\nOr send MENU for options.'
    )
    return true
  }

  try {
    let petitionId = signPayload.petitionId
    if (!petitionId) {
      const activePetitions = await getPetitions(true, true)
      if (!activePetitions.length) {
        await sendWhatsAppMessage(from, 'No active petitions are available right now.')
        await saveWhatsAppSession(from, { mode: 'idle' })
        return true
      }
      petitionId = activePetitions[0].id
    }

    await signPetition(petitionId, {
      userId: undefined,
      name: signPayload.name,
      email: signPayload.email,
      anonymous: signPayload.anonymous,
    })

    await saveWhatsAppSession(from, { mode: 'awaiting_menu' })
    await sendWhatsAppMessage(
      from,
      `Thank you, ${signPayload.name}. Your petition signature has been recorded successfully.`
    )
    await sendWhatsAppMenuInteractive(from)
  } catch (err: any) {
    console.error('Error signing petition from WhatsApp:', err)
    const friendly = getFriendlyPetitionError(err?.message || 'Failed to sign petition')
    await sendWhatsAppMessage(from, friendly)
    await sendWhatsAppMenuInteractive(from)
  }

  return true
}

async function startPetitionFlow(from: string): Promise<void> {
  try {
    const petitions = await getPetitions(true, true)
    if (!petitions.length) {
      await saveWhatsAppSession(from, { mode: 'idle' })
      await sendWhatsAppMessage(from, 'No active petitions are available at the moment.\n\nSend MENU to go back.')
      return
    }

    const top = petitions.slice(0, 8)
    const lines = top.map((p, i) => `${i + 1}. ${p.title}`)
    await saveWhatsAppSession(from, {
      mode: 'petition_sign',
      pollPick: null,
      pollAnswer: null,
      pendingReportId: null,
      reportDraft: null,
    })
    await sendWhatsAppMessage(
      from,
      `Petition submission\n\nActive petitions:\n\n${lines.join('\n\n')}\n\n` +
        `To sign, reply with:\nYour Full Name,your@email.com\n\n` +
        `Example:\nJane Doe,jane@email.com\n\nSend MENU to cancel.`
    )
  } catch (err) {
    console.error('Error starting petition flow on WhatsApp:', err)
    await saveWhatsAppSession(from, { mode: 'idle' })
    await sendWhatsAppMessage(from, 'Sorry, I could not load petitions right now. Please try again shortly.')
  }
}

async function startSubscribeFlow(from: string): Promise<void> {
  await saveWhatsAppSession(from, {
    mode: 'subscribe',
    pollPick: null,
    pollAnswer: null,
    pendingReportId: null,
    reportDraft: null,
  })
  await sendWhatsAppMessage(
    from,
    'Email subscribe\n\nPlease send your email address.\n\nExample: you@email.com\n\nSend MENU to cancel.'
  )
}

async function startPollsFlow(from: string): Promise<void> {
  try {
    const surveys = (await getSurveys('active')).filter(isSurveyOpen).slice(0, 8)
    if (!surveys.length) {
      await saveWhatsAppSession(from, { mode: 'idle' })
      await sendWhatsAppMessage(from, 'No active polls are available right now.\n\nSend MENU to go back.')
      return
    }

    await saveWhatsAppSession(from, {
      mode: 'poll_pick',
      pollPick: {
        surveys: surveys.map((s) => ({ id: s.id, title: s.title })),
      },
      pollAnswer: null,
      pendingReportId: null,
      reportDraft: null,
    })

    // Interactive list picker (single-select)
    await sendWhatsAppInteractiveMessage(from, {
      type: 'list',
      body: { text: 'Active polls' },
      action: {
        button: 'Choose',
        sections: [
          {
            title: 'Polls',
            rows: surveys.map((s) => ({
              id: s.id,
              title: s.title,
            })),
          },
        ],
      },
    })
  } catch (err) {
    console.error('Error listing polls on WhatsApp:', err)
    await saveWhatsAppSession(from, { mode: 'idle' })
    await sendWhatsAppMessage(from, 'Sorry, I could not load polls right now. Please try again shortly.')
  }
}

async function beginPollAnswers(from: string, surveyId: string): Promise<void> {
  const session = await getWhatsAppSession(from)
  const survey = await getSurveyById(surveyId)
  if (!survey || !isSurveyOpen(survey)) {
    await saveWhatsAppSession(from, { mode: 'idle', pollPick: null, pollAnswer: null })
    await sendWhatsAppMessage(from, 'That poll is no longer available.\n\nSend MENU to see options.')
    return
  }

  const already =
    hasPollVoted(session, survey.id, from) ||
    (await hasUserRespondedToSurvey(survey.id, whatsappUserId(from)))
  if (already) {
    await markPollVoted(from, survey.id)
    await saveWhatsAppSession(from, { mode: 'idle', pollPick: null, pollAnswer: null })
    await sendWhatsAppMessage(
      from,
      `You have already responded to "${survey.title}".`
    )
    await sendWhatsAppMenuInteractive(from)
    return
  }

  const questions = [...(survey.questions || [])].sort((a, b) => a.order - b.order)
  const pollAnswer: PollAnswerSession = {
    surveyId: survey.id,
    title: survey.title,
    questions,
    questionIndex: 0,
    answers: [],
  }

  await saveWhatsAppSession(from, {
    mode: 'poll_answer',
    pollPick: null,
    pollAnswer,
  })

  await sendWhatsAppMessage(from, `Poll: ${survey.title}`)
  await sendPollQuestionInteractiveOrText(from, pollAnswer, 0)
}

async function sendPollQuestionInteractiveOrText(
  from: string,
  pollSession: PollAnswerSession,
  questionIndex: number
): Promise<void> {
  const question = pollSession.questions[questionIndex]
  if (!question) return

  const header = `Question ${questionIndex + 1} of ${pollSession.questions.length}:\n${question.text}`
  const optionalHint = question.required ? '' : '\nOptional: type SKIP to skip'

  if (question.type === 'yes_no') {
    await sendWhatsAppInteractiveMessage(from, {
      type: 'button',
      body: { text: `${header}${optionalHint}`.slice(0, 1024) },
      action: {
        buttons: [
          { type: 'reply', reply: { id: POLL_YES_NO_IDS.YES, title: 'Yes' } },
          { type: 'reply', reply: { id: POLL_YES_NO_IDS.NO, title: 'No' } },
        ],
      },
    })
    return
  }

  if (question.type === 'rating') {
    const min = question.minRating ?? 1
    const max = question.maxRating ?? 5
    await sendWhatsAppInteractiveMessage(from, {
      type: 'list',
      body: { text: `${header}${optionalHint}`.slice(0, 1024) },
      action: {
        button: 'Choose',
        sections: [
          {
            title: 'Rating',
            rows: Array.from({ length: max - min + 1 }).map((_, idx) => {
              const n = min + idx
              return { id: `rate:${n}`, title: String(n) }
            }),
          },
        ],
      },
    })
    return
  }

  if (question.type === 'multiple_choice') {
    const options = question.options || []
    await sendWhatsAppInteractiveMessage(from, {
      type: 'list',
      body: { text: `${header}${optionalHint}`.slice(0, 1024) },
      action: {
        button: 'Choose',
        sections: [
          {
            title: 'Options',
            rows: options.map((opt, idx) => ({
              id: `mc:${idx}`,
              title: opt.slice(0, 80),
            })),
          },
        ],
      },
    })
    return
  }

  // checkbox and free-text questions stay text-based
  await sendWhatsAppMessage(from, formatQuestionPrompt(question, questionIndex, pollSession.questions.length))
}

async function handleMenuChoice(from: string, upperText: string): Promise<boolean> {
  if (
    upperText === '1' ||
    upperText === 'REPORT' ||
    upperText === 'START REPORT' ||
    upperText === 'REPORT VIOLATION'
  ) {
    await startReportFlow(from)
    return true
  }

  if (upperText === '2' || upperText === 'PETITIONS' || upperText === 'LIST PETITIONS' || upperText === 'SIGN') {
    await startPetitionFlow(from)
    return true
  }

  if (
    upperText === '3' ||
    upperText === 'EMAIL' ||
    upperText === 'SUBSCRIBE' ||
    upperText === 'EMAIL SUBSCRIBE'
  ) {
    await startSubscribeFlow(from)
    return true
  }

  if (upperText === '4' || upperText === 'POLLS' || upperText === 'SURVEYS' || upperText === 'POLL') {
    await startPollsFlow(from)
    return true
  }

  return false
}

function getFriendlyPetitionError(errorMessage: string): string {
  const msg = (errorMessage || '').toLowerCase()
  if (msg.includes('already signed')) {
    return 'This email has already signed the current petition.'
  }
  if (msg.includes('petition not found')) {
    return 'I could not find an active petition to sign right now.'
  }
  return 'I could not complete your petition signature right now.'
}

function getFriendlyWhatsAppApiError(data: any): string {
  const raw = String(data?.error?.message || '').toLowerCase()
  if (raw.includes('error validating access token') || raw.includes('session has expired')) {
    return 'WhatsApp service token expired. Please refresh the Meta access token.'
  }
  if (raw.includes('unsupported post request')) {
    return 'WhatsApp configuration issue: invalid phone number ID or endpoint.'
  }
  if (raw.includes('recipient') || raw.includes('not in allowed list')) {
    return 'Recipient is not enabled for test messaging in Meta.'
  }
  return 'WhatsApp API request failed.'
}

function parseSignCommand(text: string) {
  // Supported formats:
  // 1) Full Name,email@example.com
  // 2) SIGN|Full Name|email@example.com
  // 3) SIGN|petitionId|Full Name|email@example.com [legacy]
  const raw = (text || '').trim()

  // Plain format: "Name,email"
  if (!raw.toUpperCase().startsWith('SIGN|') && raw.includes(',')) {
    const [namePart, emailPart] = raw.split(',', 2).map((p) => p.trim())
    if (namePart && emailPart && emailPart.includes('@')) {
      return {
        petitionId: undefined as string | undefined,
        name: namePart,
        email: emailPart,
        anonymous: false,
      }
    }
  }

  const parts = text.split('|').map((p) => p.trim())
  if (parts.length < 3) return null
  if (parts[0].toUpperCase() !== 'SIGN') return null

  // New simplified format
  if (parts.length === 3) {
    return {
      petitionId: undefined as string | undefined,
      name: parts[1],
      email: parts[2],
      anonymous: false,
    }
  }

  // Legacy format with explicit petitionId
  return {
    petitionId: parts[1],
    name: parts[2],
    email: parts[3],
    anonymous: false,
  }
}

async function getWhatsAppMediaMetadata(mediaId: string): Promise<{
  id: string
  mime_type?: string
  sha256?: string
  file_size?: number
  url?: string
} | null> {
  if (!WHATSAPP_TOKEN || !mediaId) return null

  try {
    const response = await fetch(`https://graph.facebook.com/v18.0/${mediaId}`, {
      headers: {
        Authorization: `Bearer ${WHATSAPP_TOKEN}`,
      },
    })
    if (!response.ok) return null
    const data = await response.json()
    return {
      id: data.id,
      mime_type: data.mime_type,
      sha256: data.sha256,
      file_size: data.file_size,
      url: data.url,
    }
  } catch (error) {
    console.error('Failed to fetch WhatsApp media metadata:', error)
    return null
  }
}

function getExtensionFromMimeType(mimeType: string): string {
  const map: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
  }
  return map[mimeType.toLowerCase()] || 'jpg'
}

async function downloadWhatsAppMedia(url: string): Promise<{ buffer: Buffer; contentType: string }> {
  if (!WHATSAPP_TOKEN) {
    throw new Error('WhatsApp token is not configured')
  }

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${WHATSAPP_TOKEN}`,
    },
  })

  if (!response.ok) {
    throw new Error(`Failed to download WhatsApp media (${response.status})`)
  }

  const contentType = response.headers.get('content-type') || 'application/octet-stream'
  const arrayBuffer = await response.arrayBuffer()
  const buffer = Buffer.from(arrayBuffer)

  if (!contentType.startsWith('image/')) {
    throw new Error('Unsupported media type. Only images are accepted.')
  }
  if (buffer.byteLength > MAX_IMAGE_BYTES) {
    throw new Error('Image exceeds maximum size limit (15MB)')
  }

  return { buffer, contentType }
}

/**
 * Webhook verification (GET request from Meta)
 * Meta sends this to verify your webhook URL
 */
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const mode = searchParams.get('hub.mode')
  const token = searchParams.get('hub.verify_token')
  const challenge = searchParams.get('hub.challenge')

  console.log('WhatsApp webhook verification:', { mode, token, challenge: challenge?.substring(0, 20) })

  if (mode === 'subscribe' && token === VERIFY_TOKEN) {
    console.log('Webhook verified successfully!')
    return new NextResponse(challenge, { status: 200 })
  }

  console.log('Webhook verification failed')
  return new NextResponse('Forbidden', { status: 403 })
}

/**
 * Receive incoming messages (POST request from Meta)
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    // Extract message data from Meta's webhook format
    const entry = body.entry?.[0]
    const changes = entry?.changes?.[0]
    const value = changes?.value
    const messages = value?.messages

    if (messages && messages.length > 0) {
      const message = messages[0]
      const from = message.from // Sender's phone number
      const messageType = message.type

      if (messageType === 'text') {
        const text = message.text?.body

        console.log(`WhatsApp message from ${from}: ${text}`)

        const trimmedText = (text || '').trim()
        const upperText = trimmedText.toUpperCase()
        const session = await getWhatsAppSession(from)

        // 0) Main menu
        if (upperText === 'MENU' || upperText === 'HELP' || upperText === 'HI' || upperText === 'HELLO' || upperText === 'START') {
          await sendWhatsAppMenuInteractive(from)
          return NextResponse.json({ success: true })
        }

        // Menu choices: while awaiting menu, OR bare 1/2/3 when not mid-flow
        const inExclusiveFlow = ['subscribe', 'petition_sign', 'report', 'poll_pick', 'poll_answer'].includes(
          session.mode
        )
        const looksLikeMenuChoice =
          upperText === '1' ||
          upperText === '2' ||
          upperText === '3' ||
          upperText === '4' ||
          upperText === 'PETITIONS' ||
          upperText === 'LIST PETITIONS' ||
          upperText === 'SIGN' ||
          upperText === 'EMAIL' ||
          upperText === 'SUBSCRIBE' ||
          upperText === 'EMAIL SUBSCRIBE' ||
          upperText === 'POLLS' ||
          upperText === 'SURVEYS' ||
          upperText === 'POLL' ||
          upperText === 'REPORT' ||
          upperText === 'START REPORT' ||
          upperText === 'REPORT VIOLATION'

        if (session.mode === 'awaiting_menu' || (!inExclusiveFlow && looksLikeMenuChoice)) {
          const handled = await handleMenuChoice(from, upperText)
          if (handled) return NextResponse.json({ success: true })
          if (session.mode === 'awaiting_menu') {
            await sendWhatsAppMenuInteractive(from)
            return NextResponse.json({ success: true })
          }
        }

        // Email subscribe mode
        if (session.mode === 'subscribe') {
          const email = trimmedText.toLowerCase()
          if (!isValidEmail(email)) {
            await sendWhatsAppMessage(
              from,
              'That does not look like a valid email.\n\nPlease send your email address (example: you@email.com), or send MENU to cancel.'
            )
            return NextResponse.json({ success: true })
          }

          try {
            const result = await createNewsletterSubscriptionAdmin(email)
            await saveWhatsAppSession(from, { mode: 'awaiting_menu' })
            await sendWhatsAppMessage(
              from,
              result.alreadySubscribed
                ? `${email} is already subscribed to our updates.`
                : `Thank you. ${email} has been subscribed to our updates.`
            )
            await sendWhatsAppMenuInteractive(from)
          } catch (subscribeError) {
            console.error('Failed to subscribe email from WhatsApp:', subscribeError)
            await sendWhatsAppMessage(
              from,
              'I could not complete your subscription right now. Please try again shortly.'
            )
            await sendWhatsAppMenuInteractive(from)
          }
          return NextResponse.json({ success: true })
        }

        // Petition sign mode (guided submission after MENU → Sign petition)
        if (session.mode === 'petition_sign') {
          const handled = await handlePetitionSignature(from, trimmedText)
          if (!handled) {
            await sendWhatsAppMessage(
              from,
              'To sign the petition, reply with:\nYour Full Name,your@email.com\n\nExample:\nJane Doe,jane@email.com\n\nSend MENU to cancel.'
            )
          }
          return NextResponse.json({ success: true })
        }

        // Poll picker
        if (session.mode === 'poll_pick' && session.pollPick?.surveys?.length) {
          const surveys = session.pollPick.surveys
          const n = Number.parseInt(trimmedText, 10)
          if (!Number.isInteger(n) || n < 1 || n > surveys.length) {
            await sendWhatsAppMessage(
              from,
              `Please reply with a poll number from 1 to ${surveys.length}, or send MENU to cancel.`
            )
            return NextResponse.json({ success: true })
          }

          try {
            await beginPollAnswers(from, surveys[n - 1].id)
          } catch (err) {
            console.error('Error starting WhatsApp poll:', err)
            await saveWhatsAppSession(from, { mode: 'idle', pollPick: null })
            await sendWhatsAppMessage(from, 'I could not start that poll right now. Please try again shortly.')
          }
          return NextResponse.json({ success: true })
        }

        // Poll answering
        if (session.mode === 'poll_answer' && session.pollAnswer) {
          const pollSession = session.pollAnswer
          const question = pollSession.questions[pollSession.questionIndex]
          const parsed = parsePollAnswer(question, trimmedText)

          if (!parsed.ok) {
            await sendWhatsAppMessage(from, `${parsed.error}\n\nOr send MENU to cancel.`)
            return NextResponse.json({ success: true })
          }

          const answers = [...(pollSession.answers || [])]
          if (!(typeof parsed.value === 'string' && parsed.value === '' && !question.required)) {
            answers.push({
              questionId: question.id,
              value: parsed.value,
            })
          }

          const nextIndex = pollSession.questionIndex + 1
          if (nextIndex < pollSession.questions.length) {
            const nextPoll: PollAnswerSession = {
              ...pollSession,
              questionIndex: nextIndex,
              answers,
            }
            await saveWhatsAppSession(from, { mode: 'poll_answer', pollAnswer: nextPoll })
            await sendPollQuestionInteractiveOrText(from, nextPoll, nextIndex)
            return NextResponse.json({ success: true })
          }

          try {
            await submitSurveyResponse({
              surveyId: pollSession.surveyId,
              userId: whatsappUserId(from),
              isAnonymous: true,
              answers,
            })
            await markPollVoted(from, pollSession.surveyId)
            await saveWhatsAppSession(from, { mode: 'awaiting_menu', pollAnswer: null })
            await sendWhatsAppMessage(
              from,
              `Thank you. Your response to "${pollSession.title}" has been recorded.`
            )
            await sendWhatsAppMenuInteractive(from)
          } catch (err) {
            console.error('Error submitting WhatsApp poll response:', err)
            await sendWhatsAppMessage(
              from,
              'I could not save your poll response right now. Please try again shortly.'
            )
            await sendWhatsAppMenuInteractive(from)
          }
          return NextResponse.json({ success: true })
        }

        // Reporting mode command (also available via MENU → Report Violation)
        if (upperText === 'REPORT' || upperText === 'START REPORT' || upperText === 'REPORT VIOLATION') {
          await startReportFlow(from)
          return NextResponse.json({ success: true })
        }

        // Report form (step-by-step fields)
        if (session.mode === 'report') {
          const draft = session.reportDraft
          if (!draft) {
            await startReportFlow(from)
            return NextResponse.json({ success: true })
          }

          const field = REPORT_FORM_FIELDS[draft.fieldIndex]
          if (!field) {
            await startReportFlow(from)
            return NextResponse.json({ success: true })
          }

          if (field.type === 'photo') {
            await sendWhatsAppMessage(
              from,
              'Please send a photo now, tap Skip photo, or send MENU to cancel.'
            )
            return NextResponse.json({ success: true })
          }

          await advanceReportAfterText(from, draft, trimmedText)
          return NextResponse.json({ success: true })
        }

        // Free-form petition sign (Name,email) without needing menu first
        if (await handlePetitionSignature(from, trimmedText)) {
          return NextResponse.json({ success: true })
        }

        // Default interface: interactive menu
        await sendWhatsAppMenuInteractive(from)
      } else if (messageType === 'interactive') {
        const interactive = message.interactive || {}
        const session = await getWhatsAppSession(from)
        const buttonReplyId = interactive?.button_reply?.id as string | undefined
        const listReplyId = interactive?.list_reply?.id as string | undefined

        // Main menu via interactive list/button reply
        const menuReplyId = listReplyId || buttonReplyId
        if (menuReplyId && MENU_ID_SET.has(menuReplyId)) {
          const handled = await handleMenuId(from, menuReplyId)
          if (handled) return NextResponse.json({ success: true })
        }

        // Report form: skip optional photo
        if (buttonReplyId === REPORT_PHOTO_IDS.SKIP && session.mode === 'report') {
          await handleReportPhotoSkip(from)
          return NextResponse.json({ success: true })
        }

        // Poll picker list -> start poll answers
        if (listReplyId && session.mode === 'poll_pick') {
          await beginPollAnswers(from, listReplyId)
          return NextResponse.json({ success: true })
        }

        // Poll question answers
        if (session.mode === 'poll_answer' && session.pollAnswer) {
          const pollSession = session.pollAnswer
          const question = pollSession.questions[pollSession.questionIndex]
          if (!question) {
            await saveWhatsAppSession(from, { mode: 'idle', pollPick: null, pollAnswer: null })
            await sendWhatsAppMessage(from, 'Poll session expired. Send MENU to start again.')
            return NextResponse.json({ success: true })
          }

          let rawForParse: string | null = null
          if (question.type === 'yes_no' && buttonReplyId) {
            rawForParse = buttonReplyId === POLL_YES_NO_IDS.YES ? '1' : buttonReplyId === POLL_YES_NO_IDS.NO ? '2' : null
          }
          if (question.type === 'rating' && listReplyId && isRateRowId(listReplyId)) {
            rawForParse = String(parseRateFromRowId(listReplyId) ?? '')
          }
          if (question.type === 'multiple_choice' && listReplyId && isMcRowId(listReplyId)) {
            const idx = parseMcIndexFromRowId(listReplyId)
            rawForParse = idx !== null ? String(idx + 1) : null
          }

          if (!rawForParse) {
            await sendWhatsAppMessage(from, 'Please use the provided options, or type MENU to go back.')
            return NextResponse.json({ success: true })
          }

          const parsed = parsePollAnswer(question, rawForParse)
          if (!parsed.ok) {
            await sendWhatsAppMessage(from, `${parsed.error}\n\nOr send MENU to cancel.`)
            return NextResponse.json({ success: true })
          }

          const answers = [...(pollSession.answers || [])]
          if (!(typeof parsed.value === 'string' && parsed.value === '' && !question.required)) {
            answers.push({
              questionId: question.id,
              value: parsed.value,
            })
          }

          const nextIndex = pollSession.questionIndex + 1
          if (nextIndex < pollSession.questions.length) {
            const nextPoll: PollAnswerSession = {
              ...pollSession,
              questionIndex: nextIndex,
              answers,
            }
            await saveWhatsAppSession(from, { mode: 'poll_answer', pollAnswer: nextPoll })
            await sendPollQuestionInteractiveOrText(from, nextPoll, nextIndex)
            return NextResponse.json({ success: true })
          }

          try {
            await submitSurveyResponse({
              surveyId: pollSession.surveyId,
              userId: whatsappUserId(from),
              isAnonymous: true,
              answers,
            })
            await markPollVoted(from, pollSession.surveyId)
            await saveWhatsAppSession(from, { mode: 'awaiting_menu', pollAnswer: null, pollPick: null })
            await sendWhatsAppMessage(
              from,
              `Thank you. Your response to "${pollSession.title}" has been recorded.`
            )
            await sendWhatsAppMenuInteractive(from)
          } catch (err) {
            console.error('Error submitting WhatsApp poll response:', err)
            await sendWhatsAppMessage(
              from,
              'I could not save your poll response right now. Please try again shortly.'
            )
            await sendWhatsAppMenuInteractive(from)
          }
          return NextResponse.json({ success: true })
        }

        // If interactive arrives outside expected context, show menu
        await sendWhatsAppMenuInteractive(from)
        return NextResponse.json({ success: true })
      } else if (messageType === 'image') {
        const image = message.image
        const mediaId = image?.id
        const caption = (image?.caption || '').trim()
        const session = await getWhatsAppSession(from)

        // Only accept images inside the report form photo step
        if (session.mode !== 'report' || !session.reportDraft) {
          await sendWhatsAppMessage(
            from,
            'To send photo evidence, open MENU → Report Violation and complete the form first.'
          )
          await sendWhatsAppMenuInteractive(from)
          return NextResponse.json({ success: true })
        }

        const draft = session.reportDraft
        const field = REPORT_FORM_FIELDS[draft.fieldIndex]
        if (!field || field.id !== 'photo') {
          const label = field?.label || 'current field'
          await sendWhatsAppMessage(
            from,
            `Please answer *${label}* first (text reply). You can send a photo on the last step.`
          )
          await sendReportFieldPrompt(from, draft)
          return NextResponse.json({ success: true })
        }

        try {
          if (!mediaId) {
            throw new Error('Missing image media ID')
          }

          const mediaMeta = mediaId ? await getWhatsAppMediaMetadata(mediaId) : null
          if (!mediaMeta?.url) {
            throw new Error('Could not resolve WhatsApp image URL')
          }

          let uploadedMediaUrl = mediaMeta.url
          let uploadedStoragePath: string | undefined
          let uploadErrorMessage: string | undefined

          try {
            const { buffer, contentType } = await downloadWhatsAppMedia(mediaMeta.url)
            const extension = getExtensionFromMimeType(contentType)
            const datePrefix = new Date().toISOString().slice(0, 10)
            const storagePath = `incident-reports/${datePrefix}/${Date.now()}-${mediaId}.${extension}`
            const { downloadUrl } = await uploadBufferToStorage(buffer, storagePath, contentType)
            uploadedMediaUrl = downloadUrl
            uploadedStoragePath = storagePath
          } catch (uploadError: any) {
            uploadErrorMessage = uploadError?.message || 'Storage upload failed'
            console.error('Storage upload failed, using WhatsApp media URL fallback:', uploadError)
          }

          const reportId = await submitReportDraft(from, draft, {
            messageId: message.id || undefined,
            media: {
              whatsappMediaId: mediaId || undefined,
              whatsappMediaUrl: mediaMeta?.url || undefined,
              mediaMimeType: mediaMeta?.mime_type || undefined,
              mediaSha256: mediaMeta?.sha256 || undefined,
              mediaFileSize: mediaMeta?.file_size || undefined,
              mediaUrl: uploadedMediaUrl,
              storagePath: uploadedStoragePath,
              caption: caption || undefined,
              errorMessage: uploadErrorMessage,
            },
          })

          await finishReportFlow(from, reportId)
        } catch (error: any) {
          console.error('Error saving WhatsApp image report:', error)
          try {
            await createIncidentReportAdmin({
              source: 'whatsapp',
              reporterPhone: from,
              messageId: message.id || undefined,
              whatsappMediaId: mediaId || undefined,
              caption: caption || undefined,
              location: draft.values.location,
              incidentDate: draft.values.date,
              incidentTime: draft.values.time,
              description: formatReportDescription(draft.values) || undefined,
              status: 'failed',
              errorMessage: error?.message || 'Failed to store image report',
            })
          } catch (createError) {
            console.error('Failed to store failed incident report record:', createError)
          }
          await saveWhatsAppSession(from, { mode: 'idle', pendingReportId: null, reportDraft: null })
          await sendWhatsAppMessage(
            from,
            'We received your image but could not save the report right now. Please try again shortly.'
          )
        }
      } else if (messageType === 'audio' || messageType === 'video') {
        // Handle unsupported media
        await sendWhatsAppMessage(
          from,
          'We currently accept image reports and text only. Please send a photo or type your message.'
        )
      }
    }

    // Always return 200 to Meta to acknowledge receipt
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('WhatsApp webhook error:', error)
    // Still return 200 to prevent Meta from retrying
    return NextResponse.json({ success: true })
  }
}

/**
 * Send a message via WhatsApp API
 */
async function sendWhatsAppMessage(to: string, message: string): Promise<boolean> {
  if (!WHATSAPP_TOKEN || !PHONE_NUMBER_ID) {
    console.error('WhatsApp credentials not configured')
    return false
  }

  try {
    const response = await fetch(
      `https://graph.facebook.com/v18.0/${PHONE_NUMBER_ID}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${WHATSAPP_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: to,
          type: 'text',
          text: { body: message },
        }),
      }
    )

    const data = await response.json()

    if (!response.ok) {
      console.error('Failed to send WhatsApp message:', {
        friendly: getFriendlyWhatsAppApiError(data),
        code: data?.error?.code,
        type: data?.error?.type,
      })
      return false
    }

    console.log('WhatsApp message sent successfully to:', to)
    return true
  } catch (error) {
    console.error('Error sending WhatsApp message:', error)
    return false
  }
}

