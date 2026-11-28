import OpenAI from 'openai'

export interface GenerateEmailReplyInput {
  fromEmail: string
  fromName?: string
  subject: string
  incomingBody: string
  instructions?: string
  /** Admin writing the reply — drafts use first person as this person. */
  replyAsName?: string
}

export interface GenerateEmailReplyResult {
  success: boolean
  bodyHtml?: string
  error?: string
}

const DEFAULT_REPLY_AS_NAME = 'Partson Manyika'

function buildSystemPrompt(replyAsName: string): string {
  return `You write email replies in the first person as ${replyAsName}, Outreach Coordinator for Transform Zimbabwe (TZ) in Zimbabwe.

Voice and style:
- Write exactly as ${replyAsName} personally typing the reply — use "I" and "my", never third person about yourself.
- Never write as an AI, assistant, or generic "team". Never say "on behalf of" or "we have received your inquiry".
- Sound like a real person who read their email: direct, warm, and human (2–4 short paragraphs).
- Address the recipient by first name when you know it.

Content rules:
- Write only the message paragraphs between the platform greeting and signature.
- Do NOT include "Hello Citizen", "Dear...", subject lines, headers, or sign-offs (Regards, name, title) — the template adds those.
- Stay aligned with Transform Zimbabwe's mission: values-driven politics, integrity, constitutional democracy, and national renewal.
- Do not invent facts, promises, dates, or legal advice.
- If something is unclear, ask one brief question as yourself.
- Output valid HTML using only <p> tags (no markdown).`
}

let openaiClient: OpenAI | null = null

function getOpenAIClient(): OpenAI {
  if (!openaiClient) {
    if (!process.env.OPENAI_API_KEY) {
      throw new Error('OpenAI API key not configured')
    }
    openaiClient = new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  }
  return openaiClient
}

function buildUserPrompt(input: GenerateEmailReplyInput): string {
  const recipient = (input.fromName || input.fromEmail || 'the sender').trim()
  const body = (input.incomingBody || '').trim() || '(empty message)'
  const writer = (input.replyAsName || DEFAULT_REPLY_AS_NAME).trim()

  let prompt = `Write my reply to this email as ${writer} (first person only).

Their email:
From: ${recipient} <${input.fromEmail}>
Subject: ${input.subject}

Message:
${body}`

  if (input.instructions?.trim()) {
    prompt += `\n\nMy notes on how I want to respond:\n${input.instructions.trim()}`
  }

  return prompt
}

export async function generateEmailReply(
  input: GenerateEmailReplyInput
): Promise<GenerateEmailReplyResult> {
  try {
    if (!input.fromEmail?.trim() && !input.subject?.trim() && !input.incomingBody?.trim()) {
      return { success: false, error: 'Email context is required' }
    }

    const openai = getOpenAIClient()
    const replyAsName = (input.replyAsName || DEFAULT_REPLY_AS_NAME).trim()
    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: buildSystemPrompt(replyAsName) },
        { role: 'user', content: buildUserPrompt({ ...input, replyAsName }) },
      ],
      temperature: 0.6,
      max_tokens: 700,
    })

    const raw = completion.choices[0]?.message?.content?.trim()
    if (!raw) {
      return { success: false, error: 'AI returned an empty reply' }
    }

    const bodyHtml = raw.startsWith('<') ? raw : `<p>${raw.replace(/\n\n+/g, '</p><p>').replace(/\n/g, '<br />')}</p>`

    return { success: true, bodyHtml }
  } catch (error: any) {
    console.error('Error generating email reply:', error)
    return {
      success: false,
      error: error?.message || 'Failed to generate reply',
    }
  }
}
