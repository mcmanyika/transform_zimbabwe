import { NextRequest } from 'next/server'
import { getAuth } from 'firebase-admin/auth'
import { getAdminDb } from '@/lib/firebase/admin'

export type AdminAuthResult =
  | { ok: true; uid: string; via: 'admin' | 'cron' }
  | { ok: false; status: number; error: string }

function getAdminAppAuth() {
  // Ensure admin app is initialized via getAdminDb side-effect
  getAdminDb()
  return getAuth()
}

export async function requireNewsMonitorAuth(request: NextRequest): Promise<AdminAuthResult> {
  const cronSecret = process.env.CRON_SECRET?.trim()
  const authHeader = request.headers.get('authorization') || ''
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''

  if (cronSecret && bearer && bearer === cronSecret) {
    return { ok: true, uid: 'cron', via: 'cron' }
  }

  // Vercel Cron sends this header when CRON_SECRET is configured as Authorization
  const vercelCron = request.headers.get('x-vercel-cron')
  if (cronSecret && vercelCron && request.headers.get('x-cron-secret') === cronSecret) {
    return { ok: true, uid: 'cron', via: 'cron' }
  }

  if (!bearer) {
    return { ok: false, status: 401, error: 'Unauthorized' }
  }

  try {
    const decoded = await getAdminAppAuth().verifyIdToken(bearer)
    const userSnap = await getAdminDb().collection('users').doc(decoded.uid).get()
    const role = userSnap.exists ? userSnap.data()?.role : null
    if (role !== 'admin') {
      return { ok: false, status: 403, error: 'Forbidden' }
    }
    return { ok: true, uid: decoded.uid, via: 'admin' }
  } catch {
    return { ok: false, status: 401, error: 'Invalid token' }
  }
}
