import { NextRequest, NextResponse } from 'next/server'
import { ISSUE_CATEGORIES } from '@/lib/news-monitor/constants'
import { createRaiseIssueSubmission } from '@/lib/news-monitor/store'
import type { IssueServiceCategory } from '@/types'

export const runtime = 'nodejs'

/** Public resident submission — PII stored server-side, never sent to AI. */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}))
    const summary = String(body?.summary || '').trim()
    const category = String(body?.category || '').trim() as IssueServiceCategory

    if (!summary || summary.length < 20) {
      return NextResponse.json(
        { success: false, error: 'Please describe the issue (at least 20 characters).' },
        { status: 400 }
      )
    }
    if (!ISSUE_CATEGORIES.includes(category)) {
      return NextResponse.json({ success: false, error: 'Invalid category' }, { status: 400 })
    }

    const id = await createRaiseIssueSubmission({
      category,
      summary: summary.slice(0, 2000),
      locality: String(body?.locality || '').trim() || null,
      district: String(body?.district || '').trim() || null,
      province: String(body?.province || '').trim() || null,
      incidentDate: String(body?.incidentDate || '').trim() || null,
      contactName: String(body?.contactName || '').trim() || null,
      contactPhone: String(body?.contactPhone || '').trim() || null,
      contactEmail: String(body?.contactEmail || '').trim() || null,
    })

    return NextResponse.json({ success: true, id })
  } catch (error: any) {
    console.error('Raise issue submit failed:', error)
    return NextResponse.json(
      { success: false, error: error?.message || 'Submission failed' },
      { status: 500 }
    )
  }
}
