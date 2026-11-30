import { NextRequest, NextResponse } from 'next/server'
import { requireNewsMonitorAuth } from '@/lib/news-monitor/auth'
import { listDrafts, listRuns } from '@/lib/news-monitor/store'
import type { NewsMonitorDraftStatus } from '@/types'

export const runtime = 'nodejs'

export async function GET(request: NextRequest) {
  const authResult = await requireNewsMonitorAuth(request)
  if (!authResult.ok) {
    return NextResponse.json({ success: false, error: authResult.error }, { status: authResult.status })
  }

  const { searchParams } = new URL(request.url)
  const status = searchParams.get('status') as NewsMonitorDraftStatus | null
  const sourceId = searchParams.get('sourceId') || undefined
  const category = searchParams.get('category') || undefined
  const location = searchParams.get('location') || undefined
  const includeRuns = searchParams.get('includeRuns') === '1'

  const drafts = await listDrafts({
    status: status || undefined,
    sourceId,
    category,
    location,
  })

  const runs = includeRuns ? await listRuns(20) : undefined

  return NextResponse.json({ success: true, drafts, runs })
}
