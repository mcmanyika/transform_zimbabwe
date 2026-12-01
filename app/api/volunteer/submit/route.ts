import { NextRequest, NextResponse } from 'next/server'
import { getAdminDb } from '@/lib/firebase/admin'

const PROVINCES = new Set([
  'Bulawayo',
  'Harare',
  'Manicaland',
  'Mashonaland Central',
  'Mashonaland East',
  'Mashonaland West',
  'Masvingo',
  'Matabeleland North',
  'Matabeleland South',
  'Midlands',
  'Diaspora',
])

export const runtime = 'nodejs'

/** Public hero / volunteer interest registration (Admin SDK). */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}))
    const name = String(body?.name || '').trim()
    const email = String(body?.email || '').trim().toLowerCase()
    const phone = String(body?.phone || '').trim()
    const province = String(body?.province || '').trim()
    const interest = String(body?.interest || '').trim()
    const message = String(body?.message || '').trim()

    if (!name || name.length < 2) {
      return NextResponse.json({ success: false, error: 'Please enter your full name.' }, { status: 400 })
    }
    if (!email || !email.includes('@')) {
      return NextResponse.json({ success: false, error: 'Please enter a valid email.' }, { status: 400 })
    }
    if (!province || !PROVINCES.has(province)) {
      return NextResponse.json({ success: false, error: 'Please select a province.' }, { status: 400 })
    }
    if (!interest) {
      return NextResponse.json({ success: false, error: 'Please select an area of interest.' }, { status: 400 })
    }

    const db = getAdminDb()
    const ref = db.collection('volunteers').doc()
    const now = new Date()

    await ref.set({
      id: ref.id,
      userId: 'anonymous',
      name,
      email,
      phone: phone || null,
      state: province,
      availability: 'To be confirmed',
      skills: [interest],
      experience: `Hero volunteer interest: ${interest}`,
      motivation: message || `Interested in volunteering — ${interest}`,
      source: 'hero',
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    })

    return NextResponse.json({ success: true, id: ref.id })
  } catch (error: any) {
    console.error('Volunteer submit failed:', error)
    return NextResponse.json(
      { success: false, error: error?.message || 'Submission failed' },
      { status: 500 }
    )
  }
}
