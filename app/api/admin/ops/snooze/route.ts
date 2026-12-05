import { NextRequest, NextResponse } from 'next/server'
import { requireNewsMonitorAuth } from '@/lib/news-monitor/auth'
import { isOpsDeskId, setSnooze } from '@/lib/desk-bots'

export const runtime = 'nodejs'

export async function POST(request: NextRequest) {
  const auth = await requireNewsMonitorAuth(request)
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  }
  if (auth.via !== 'admin') {
    return NextResponse.json({ success: false, error: 'Admin session required' }, { status: 403 })
  }

  try {
    const body = await request.json().catch(() => ({}))
    const deskId = String(body?.desk || '')
    const refId = String(body?.refId || '')
    const days = Number(body?.days || 3)

    if (!isOpsDeskId(deskId)) {
      return NextResponse.json({ success: false, error: 'Invalid desk' }, { status: 400 })
    }
    if (!refId.trim()) {
      return NextResponse.json({ success: false, error: 'refId is required' }, { status: 400 })
    }

    const result = await setSnooze({
      desk: deskId,
      refId,
      days: Number.isFinite(days) ? days : 3,
      createdBy: auth.uid,
    })

    return NextResponse.json({ success: true, snooze: result })
  } catch (error: any) {
    console.error('Ops snooze failed:', error)
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to snooze item' },
      { status: 500 }
    )
  }
}
