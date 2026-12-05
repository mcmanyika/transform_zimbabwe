import { NextRequest, NextResponse } from 'next/server'
import { requireNewsMonitorAuth } from '@/lib/news-monitor/auth'
import { getDesk, isOpsDeskId } from '@/lib/desk-bots'

export const runtime = 'nodejs'
export const maxDuration = 60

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

    if (!isOpsDeskId(deskId)) {
      return NextResponse.json({ success: false, error: 'Invalid desk' }, { status: 400 })
    }
    if (!refId.trim()) {
      return NextResponse.json({ success: false, error: 'refId is required' }, { status: 400 })
    }

    const desk = getDesk(deskId)
    if (!desk) {
      return NextResponse.json({ success: false, error: 'Desk not found' }, { status: 404 })
    }

    const result = await desk.suggestDraft(refId, auth.uid)
    if (!result.success) {
      return NextResponse.json({ success: false, error: result.error }, { status: 400 })
    }

    return NextResponse.json({ success: true, draft: result })
  } catch (error: any) {
    console.error('Ops draft failed:', error)
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to generate draft' },
      { status: 500 }
    )
  }
}
