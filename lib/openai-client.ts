import fs from 'fs'
import path from 'path'
import OpenAI from 'openai'

/**
 * Prefer OPENAI_API_KEY from `.env.local` when present so a stale shell export
 * cannot override the project key during local development.
 * On Vercel/production (no `.env.local`), uses process.env as usual.
 */
export function resolveOpenAIApiKey(): string | undefined {
  try {
    const envPath = path.join(process.cwd(), '.env.local')
    if (fs.existsSync(envPath)) {
      const text = fs.readFileSync(envPath, 'utf8')
      for (const line of text.split(/\r?\n/)) {
        if (!line.startsWith('OPENAI_API_KEY=')) continue
        const value = line
          .slice('OPENAI_API_KEY='.length)
          .trim()
          .replace(/^["']|["']$/g, '')
        if (value) {
          process.env.OPENAI_API_KEY = value
          return value
        }
      }
    }
  } catch {
    // fall through to process.env
  }

  const fromProcess = process.env.OPENAI_API_KEY?.trim()
  return fromProcess || undefined
}

let openaiClient: OpenAI | null = null
let openaiClientKey: string | null = null

export function getOpenAIClient(): OpenAI {
  const apiKey = resolveOpenAIApiKey()
  if (!apiKey) {
    throw new Error('OpenAI API key not configured')
  }
  if (!openaiClient || openaiClientKey !== apiKey) {
    openaiClient = new OpenAI({ apiKey })
    openaiClientKey = apiKey
  }
  return openaiClient
}
