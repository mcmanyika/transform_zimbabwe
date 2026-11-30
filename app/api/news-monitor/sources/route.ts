import { NextRequest, NextResponse } from 'next/server'
import { requireNewsMonitorAuth } from '@/lib/news-monitor/auth'
import {
  listNewsMonitorSources,
  seedNewsMonitorSources,
  upsertNewsMonitorSource,
} from '@/lib/news-monitor/store'

export const runtime = 'nodejs'

export async function GET(request: NextRequest) {
  const authResult = await requireNewsMonitorAuth(request)
  if (!authResult.ok) {
    return NextResponse.json({ success: false, error: authResult.error }, { status: authResult.status })
  }

  const sources = await listNewsMonitorSources()
  return NextResponse.json({ success: true, sources })
}

export async function POST(request: NextRequest) {
  const authResult = await requireNewsMonitorAuth(request)
  if (!authResult.ok) {
    return NextResponse.json({ success: false, error: authResult.error }, { status: authResult.status })
  }

  const body = await request.json().catch(() => ({}))

  if (body?.action === 'seed') {
    const result = await seedNewsMonitorSources()
    return NextResponse.json({ success: true, ...result })
  }

  const id = String(body?.id || '').trim()
  const publisherName = String(body?.publisherName || '').trim()
  const homepageUrl = String(body?.homepageUrl || '').trim()
  const feedOrSectionUrl = String(body?.feedOrSectionUrl || '').trim()
  if (!id || !publisherName || !homepageUrl || !feedOrSectionUrl) {
    return NextResponse.json({ success: false, error: 'Missing required fields' }, { status: 400 })
  }

  await upsertNewsMonitorSource(id, {
    publisherName,
    homepageUrl,
    feedOrSectionUrl,
    ingestionMethod: body.ingestionMethod || 'manual',
    enabled: Boolean(body.enabled),
    notes: body.notes || null,
  })

  return NextResponse.json({ success: true })
}

export async function PATCH(request: NextRequest) {
  const authResult = await requireNewsMonitorAuth(request)
  if (!authResult.ok) {
    return NextResponse.json({ success: false, error: authResult.error }, { status: authResult.status })
  }

  const body = await request.json().catch(() => ({}))
  const id = String(body?.id || '').trim()
  if (!id) {
    return NextResponse.json({ success: false, error: 'Source id required' }, { status: 400 })
  }

  const patch: Record<string, unknown> = {}
  if (typeof body.enabled === 'boolean') patch.enabled = body.enabled
  if (typeof body.feedOrSectionUrl === 'string') patch.feedOrSectionUrl = body.feedOrSectionUrl
  if (typeof body.homepageUrl === 'string') patch.homepageUrl = body.homepageUrl
  if (typeof body.publisherName === 'string') patch.publisherName = body.publisherName
  if (typeof body.ingestionMethod === 'string') patch.ingestionMethod = body.ingestionMethod
  if (typeof body.notes === 'string') patch.notes = body.notes

  await upsertNewsMonitorSource(id, {
    publisherName: String(body.publisherName || 'Source'),
    homepageUrl: String(body.homepageUrl || 'https://example.com'),
    feedOrSectionUrl: String(body.feedOrSectionUrl || 'https://example.com'),
    ...patch,
  } as any)

  return NextResponse.json({ success: true })
}
