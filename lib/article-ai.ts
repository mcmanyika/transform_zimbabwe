import OpenAI from 'openai'
import { z } from 'zod'
import type { NewsCategory } from '@/types'

export type ArticleTone = 'statement' | 'update' | 'op-ed' | 'event'
export type ArticleLength = 'short' | 'medium' | 'long'

const articleDraftSchema = z.object({
  title: z.string().min(3).max(160),
  description: z.string().min(20).max(220),
  contentHtml: z.string().min(40),
  authorSuggestion: z.string().nullable().optional(),
})

export type ArticleDraftResult = z.infer<typeof articleDraftSchema>

export type GenerateArticleInput = {
  topic: string
  category: NewsCategory
  tone: ArticleTone
  length: ArticleLength
  keyFacts?: string
  notes?: string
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

function lengthGuidance(length: ArticleLength): string {
  switch (length) {
    case 'short':
      return 'Write 2–4 short paragraphs.'
    case 'long':
      return 'Write 6–9 short paragraphs with clear section structure.'
    default:
      return 'Write 4–6 short paragraphs.'
  }
}

function toneGuidance(tone: ArticleTone): string {
  switch (tone) {
    case 'statement':
      return 'Official press/party statement: formal, clear, measured.'
    case 'event':
      return 'Event notice: practical details first, inviting but professional.'
    case 'op-ed':
      return 'Opinion/commentary: persuasive but grounded, no invented evidence.'
    default:
      return 'News update: informative, concise, neutral-professional.'
  }
}

const SYSTEM_PROMPT = `You are a drafting assistant for Transform Zimbabwe (TZ), a values-driven political party in Zimbabwe focused on national renewal, honesty, trust, integrity, and constitutional democracy.

Return ONLY valid JSON:
{
  "title": string,
  "description": string,
  "contentHtml": string,
  "authorSuggestion": string|null
}

Rules:
- Never invent facts, quotes, statistics, dates, names, or events.
- Use ONLY the topic/facts/notes provided by staff. If something is missing, insert a clear placeholder like [VERIFY: date] or [VERIFY: location].
- description must be SEO-friendly, about 120–180 characters, plain text (no HTML).
- contentHtml must be valid HTML using only <p>, <h2>, <h3>, <ul>, <ol>, <li>, <strong>, <em>, <blockquote>. No scripts, links to unknown sources, or markdown.
- Stay aligned with Transform Zimbabwe voice: dignified, constructive, values-driven.
- Do not auto-publish language; this is a draft for human review.
- Do not claim endorsement by officials unless that fact is provided.`

export async function generateArticleDraft(
  input: GenerateArticleInput
): Promise<{ success: true; draft: ArticleDraftResult } | { success: false; error: string }> {
  try {
    const topic = input.topic.trim()
    if (topic.length < 10) {
      return { success: false, error: 'Topic / talking points must be at least 10 characters.' }
    }

    const openai = getOpenAIClient()
    const userPrompt = `Draft a Transform Zimbabwe article.

Category: ${input.category}
Tone: ${input.tone} — ${toneGuidance(input.tone)}
Length: ${input.length} — ${lengthGuidance(input.length)}

Topic / talking points:
${topic}

Key facts (do not invent beyond these):
${(input.keyFacts || '').trim() || '(none provided)'}

Extra notes for the writer:
${(input.notes || '').trim() || '(none)'}`

    const completion = await openai.chat.completions.create({
      model: process.env.ARTICLE_AI_MODEL || 'gpt-4o-mini',
      temperature: 0.4,
      max_tokens: 2200,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userPrompt },
      ],
    })

    const raw = completion.choices[0]?.message?.content?.trim()
    if (!raw) return { success: false, error: 'AI returned an empty draft' }

    let parsed: unknown
    try {
      parsed = JSON.parse(raw)
    } catch {
      return { success: false, error: 'AI returned invalid JSON' }
    }

    const draft = articleDraftSchema.parse(parsed)
    return { success: true, draft }
  } catch (error: any) {
    console.error('generateArticleDraft failed:', error)
    if (error?.name === 'ZodError') {
      return { success: false, error: 'AI draft failed validation — try again with clearer facts.' }
    }
    return { success: false, error: error?.message || 'Failed to generate article draft' }
  }
}
