import { NextRequest, NextResponse } from 'next/server'
import { generateEmailReply } from '@/lib/email-reply-ai'

export async function POST(request: NextRequest) {
  try {
    const { fromEmail, fromName, subject, incomingBody, instructions, replyAsName } = await request.json()

    const result = await generateEmailReply({
      fromEmail: (fromEmail || '').trim(),
      fromName: (fromName || '').trim() || undefined,
      subject: (subject || '').trim() || '(No Subject)',
      incomingBody: (incomingBody || '').trim(),
      instructions: (instructions || '').trim() || undefined,
      replyAsName: (replyAsName || '').trim() || undefined,
    })

    if (!result.success) {
      const status = result.error === 'Email context is required' ? 400 : 500
      return NextResponse.json({ success: false, error: result.error }, { status })
    }

    return NextResponse.json({ success: true, bodyHtml: result.bodyHtml })
  } catch (error: any) {
    console.error('Error in generate-reply API:', error)
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to generate reply' },
      { status: 500 }
    )
  }
}
