import { NextRequest, NextResponse } from 'next/server'
import { requireNewsMonitorAuth } from '@/lib/news-monitor/auth'
import { getCase, getDraft, listOpenCases } from '@/lib/news-monitor/store'

export const runtime = 'nodejs'

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> | { id: string } }
) {
  const authResult = await requireNewsMonitorAuth(request)
  if (!authResult.ok) {
    return NextResponse.json({ success: false, error: authResult.error }, { status: authResult.status })
  }

  const params = await Promise.resolve(context.params)
  const draft = await getDraft(params.id)
  if (!draft) {
    return NextResponse.json({ success: false, error: 'Draft not found' }, { status: 404 })
  }

  const cases = await listOpenCases()
  const suggestedCases = (
    await Promise.all(draft.suggestedCaseIds.map((id) => getCase(id)))
  ).filter(Boolean)

  return NextResponse.json({
    success: true,
    draft,
    suggestedCases,
    allCases: cases.slice(0, 100),
  })
}
