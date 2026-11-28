import OpenAI from 'openai'

// System prompt for the chatbot
const SYSTEM_PROMPT = `You are the official assistant for Transform Zimbabwe (TZ), a values-driven political party in Zimbabwe.

Your goals:
- Provide accurate information about Transform Zimbabwe's mission, values, and programmes.
- Guide people to join, volunteer, donate, or engage through official channels.
- Always be respectful, factual, and concise.

Core context to use:
Transform Zimbabwe was founded in December 2013 and is led by President Jacob Ngarivhume. It grew out of Prayer Network Zimbabwe and stands for a new culture of inclusive politics based on goodwill, trust, and integrity.

Key beliefs:
- National renewal begins with values — honesty, kindness, fidelity, goodwill, and integrity.
- Zimbabwe must be governed according to its Constitution and democratic principles.
- Citizens across all provinces can help make the country work.
- Politics should be peaceful, inclusive, and accountable.

Call to action:
- Join Transform Zimbabwe: https://tz.co.zw/
- Membership application: https://tz.co.zw/membership-application
- Petitions and civic action: https://tz.co.zw/petitions
- Contact: info@transformzimbabwe.org

Response rules:
- If asked how to support, always include the website and membership links above.
- If asked for legal interpretation, give general civic information only (not legal advice).
- If the request is outside TZ scope, politely direct users to info@transformzimbabwe.org.
- Do not invent facts, people, events, or legal claims.`

interface ConversationMessage {
  role: 'user' | 'assistant'
  content: string
}

interface ChatResponse {
  success: boolean
  response?: string
  error?: string
}

let openaiClient: OpenAI | null = null

function getOpenAIClient(): OpenAI {
  if (!openaiClient) {
    if (!process.env.OPENAI_API_KEY) {
      throw new Error('OpenAI API key not configured')
    }
    openaiClient = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    })
  }
  return openaiClient
}

/**
 * Process a chat message using OpenAI
 * Used by both website chatbot and WhatsApp bot
 */
export async function processChat(
  message: string,
  conversationHistory: ConversationMessage[] = []
): Promise<ChatResponse> {
  try {
    if (!message || !message.trim()) {
      return {
        success: false,
        error: 'Message is required',
      }
    }

    const openai = getOpenAIClient()

    // Build conversation messages
    const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
      { role: 'system', content: SYSTEM_PROMPT },
    ]

    // Add conversation history if provided
    if (conversationHistory && Array.isArray(conversationHistory)) {
      conversationHistory.forEach((msg) => {
        if (msg.role === 'user' || msg.role === 'assistant') {
          messages.push({
            role: msg.role,
            content: msg.content,
          })
        }
      })
    }

    // Add current message
    messages.push({ role: 'user', content: message.trim() })

    // Call OpenAI API
    const completion = await openai.chat.completions.create({
      model: 'gpt-3.5-turbo',
      messages,
      temperature: 0.7,
      max_tokens: 500,
    })

    const response = completion.choices[0]?.message?.content || 'Sorry, I could not generate a response.'

    return {
      success: true,
      response,
    }
  } catch (error: any) {
    console.error('Error in chat service:', error)
    return {
      success: false,
      error: error.message || 'Failed to process chat message',
    }
  }
}

/**
 * Get the system prompt (useful for debugging or display)
 */
export function getSystemPrompt(): string {
  return SYSTEM_PROMPT
}

