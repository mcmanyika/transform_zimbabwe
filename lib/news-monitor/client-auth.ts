'use client'

import { auth } from '@/lib/firebase/config'

export async function getAdminAuthHeaders(): Promise<HeadersInit> {
  const user = auth?.currentUser
  if (!user) throw new Error('Not signed in')
  const token = await user.getIdToken()
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  }
}
