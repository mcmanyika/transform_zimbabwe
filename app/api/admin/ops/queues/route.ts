import { NextRequest, NextResponse } from 'next/server'
import { requireNewsMonitorAuth } from '@/lib/news-monitor/auth'
import { getOpsQueue, isOpsDeskId } from '@/lib/desk-bots'

export const runtime = 'nodejs'
export const maxDuration = 60

export async function GET(request: NextRequest) {
  const auth = await requireNewsMonitorAuth(request)
  if (!auth.ok) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  }
  if (auth.via !== 'admin') {
    return NextResponse.json({ success: false, error: 'Admin session required' }, { status: 403 })
  }

  try {
    const { searchParams } = new URL(request.url)
    const deskRaw = searchParams.get('desk')
    const kindParam = searchParams.get('kind') || 'all'
    const limitParam = Number(searchParams.get('limit') || '80')

    if (deskRaw && !isOpsDeskId(deskRaw)) {
      return NextResponse.json({ success: false, error: 'Invalid desk' }, { status: 400 })
    }
    const deskParam = deskRaw && isOpsDeskId(deskRaw) ? deskRaw : undefined

    const kind =
      kindParam === 'triage' || kindParam === 'reminder' || kindParam === 'all' ? kindParam : 'all'

    const result = await getOpsQueue({
      desk: deskParam,
      kind,
      limit: Number.isFinite(limitParam) ? limitParam : 80,
    })

    return NextResponse.json({ success: true, ...result })
  } catch (error: any) {
    console.error('Ops queues failed:', error)
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to load ops queues' },
      { status: 500 }
    )
  }
}
