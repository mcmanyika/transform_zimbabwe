import { NextRequest, NextResponse } from 'next/server'
import { createNewsletterSubscriptionAdmin } from '@/lib/firebase/admin'

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''

    if (!email || !isValidEmail(email)) {
      return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 })
    }

    const result = await createNewsletterSubscriptionAdmin(email)
    return NextResponse.json({
      success: true,
      id: result.id,
      alreadySubscribed: result.alreadySubscribed,
      message: result.alreadySubscribed
        ? 'This email is already subscribed.'
        : 'Successfully subscribed.',
    })
  } catch (error: any) {
    console.error('Newsletter subscribe failed:', error)
    return NextResponse.json(
      { error: error?.message || 'Failed to subscribe. Please try again.' },
      { status: 500 }
    )
  }
}
