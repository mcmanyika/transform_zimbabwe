import { NextRequest, NextResponse } from 'next/server'
import { requireNewsMonitorAuth } from '@/lib/news-monitor/auth'
import { runNewsMonitorIngestion } from '@/lib/news-monitor/ingest'

export const runtime = 'nodejs'
export const maxDuration = 300

export async function POST(request: NextRequest) {
  const authResult = await requireNewsMonitorAuth(request)
  if (!authResult.ok) {
    return NextResponse.json({ success: false, error: authResult.error }, { status: authResult.status })
  }

  try {
    const body = await request.json().catch(() => ({}))
    const sourceId = typeof body?.sourceId === 'string' ? body.sourceId : undefined

    const { runId, sourceResults } = await runNewsMonitorIngestion({
      triggeredBy: authResult.via === 'cron' ? 'cron' : 'admin',
      triggeredByUid: authResult.via === 'admin' ? authResult.uid : undefined,
      sourceId,
    })

    return NextResponse.json({ success: true, runId, sourceResults })
  } catch (error: any) {
    console.error('News monitor run failed:', error)
    return NextResponse.json(
      { success: false, error: error?.message || 'Ingestion failed' },
      { status: 500 }
    )
  }
}

/** Vercel Cron can hit GET with Authorization: Bearer CRON_SECRET */
export async function GET(request: NextRequest) {
  return POST(request)
}
