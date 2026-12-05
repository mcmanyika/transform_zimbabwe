import { NextRequest, NextResponse } from 'next/server'
import { requireNewsMonitorAuth } from '@/lib/news-monitor/auth'
import { runAllDeskReminders } from '@/lib/desk-bots'

export const runtime = 'nodejs'
export const maxDuration = 60

async function handle(request: NextRequest) {
  const auth = await requireNewsMonitorAuth(request)
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  }

  try {
    const result = await runAllDeskReminders()
    return NextResponse.json({
      success: true,
      via: auth.via,
      ...result,
    })
  } catch (error: any) {
    console.error('Ops run failed:', error)
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to run ops reminders' },
      { status: 500 }
    )
  }
}

export async function GET(request: NextRequest) {
  return handle(request)
}

export async function POST(request: NextRequest) {
  return handle(request)
}
