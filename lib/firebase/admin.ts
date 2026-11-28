import { App, applicationDefault, cert, getApps, initializeApp } from 'firebase-admin/app'
import { getStorage } from 'firebase-admin/storage'
import { randomUUID } from 'crypto'

let adminApp: App | null = null

function getServiceAccount(): {
  projectId?: string
  clientEmail: string
  privateKey: string
} | null {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_KEY?.trim()
  if (!raw) return null

  const projectId =
    process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || undefined
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL || undefined

  // Full JSON service account object
  if (raw.startsWith('{')) {
    try {
      const parsed = JSON.parse(raw)
      if (parsed?.private_key && parsed?.client_email) {
        return {
          projectId: parsed.project_id || projectId,
          clientEmail: parsed.client_email,
          privateKey: String(parsed.private_key).replace(/\\n/g, '\n'),
        }
      }
    } catch (error) {
      console.error('Invalid FIREBASE_SERVICE_ACCOUNT_KEY JSON:', error)
      return null
    }
  }

  // PEM private key (optionally JSON-string-encoded) + FIREBASE_CLIENT_EMAIL
  let privateKey = raw
  if (raw.startsWith('"') && raw.endsWith('"')) {
    try {
      privateKey = JSON.parse(raw)
    } catch {
      /* keep raw */
    }
  }
  privateKey = privateKey.replace(/\\n/g, '\n')

  if (privateKey.includes('BEGIN PRIVATE KEY') && clientEmail) {
    return { projectId, clientEmail, privateKey }
  }

  return null
}

function getAdminApp(): App {
  if (adminApp) return adminApp
  if (getApps().length > 0) {
    adminApp = getApps()[0]!
    return adminApp
  }

  const serviceAccount = getServiceAccount()
  const projectId =
    serviceAccount?.projectId ||
    process.env.FIREBASE_PROJECT_ID ||
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
  const storageBucket = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET

  if (serviceAccount) {
    adminApp = initializeApp({
      credential: cert({
        projectId: serviceAccount.projectId,
        clientEmail: serviceAccount.clientEmail,
        privateKey: serviceAccount.privateKey,
      }),
      projectId,
      storageBucket,
    })
  } else {
    adminApp = initializeApp({
      credential: applicationDefault(),
      projectId,
      storageBucket,
    })
  }

  return adminApp
}

function getBucket() {
  const bucketName = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET
  if (!bucketName) {
    throw new Error('NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET is not configured')
  }
  return getStorage(getAdminApp()).bucket(bucketName)
}

export function getAdminDb() {
  try {
    // Lazy import prevents hard build failure when Firestore server bundle
    // is unavailable in some deployment environments.
    const { getFirestore } = require('firebase-admin/firestore') as {
      getFirestore: (app?: App) => any
    }
    return getFirestore(getAdminApp())
  } catch (error: any) {
    throw new Error(`Firebase Admin Firestore is unavailable: ${error?.message || String(error)}`)
  }
}

/**
 * Create or re-activate a newsletter subscription (server-side, bypasses client rules).
 * Uses the normalized email as the document ID so duplicates are impossible.
 */
export async function createNewsletterSubscriptionAdmin(
  email: string,
  userId?: string | null
): Promise<{ id: string; alreadySubscribed: boolean }> {
  const db = getAdminDb()
  const normalized = (email || '').trim().toLowerCase()
  if (!normalized || !normalized.includes('@')) {
    throw new Error('Valid email is required')
  }

  // Deterministic ID = normalized email (prevents duplicate docs)
  const docRef = db.collection('newsletterSubscriptions').doc(normalized)
  const existing = await docRef.get()
  const now = new Date()

  if (existing.exists) {
    const data = existing.data() || {}
    const alreadySubscribed = data.subscribed === true
    await docRef.set(
      {
        id: normalized,
        email: normalized,
        subscribed: true,
        updatedAt: now,
        userId: userId ?? data.userId ?? null,
      },
      { merge: true }
    )
    return { id: normalized, alreadySubscribed }
  }

  await docRef.set({
    id: normalized,
    email: normalized,
    userId: userId || null,
    subscribed: true,
    createdAt: now,
    updatedAt: now,
  })
  return { id: normalized, alreadySubscribed: false }
}

function omitUndefined<T extends Record<string, unknown>>(data: T): Partial<T> {
  const out: Partial<T> = {}
  for (const [key, value] of Object.entries(data)) {
    if (value !== undefined) {
      ;(out as Record<string, unknown>)[key] = value
    }
  }
  return out
}

/**
 * Create an incident report from the WhatsApp webhook (Admin SDK bypasses rules).
 */
export async function createIncidentReportAdmin(
  data: Record<string, unknown>
): Promise<string> {
  const db = getAdminDb()
  const docRef = db.collection('incidentReports').doc()
  const now = new Date()
  const payload = omitUndefined({
    ...data,
    id: docRef.id,
    createdAt: now,
    updatedAt: now,
  })
  await docRef.set(payload)
  return docRef.id
}

/**
 * Update an incident report from the WhatsApp webhook (Admin SDK bypasses rules).
 */
export async function updateIncidentReportAdmin(
  reportId: string,
  data: Record<string, unknown>
): Promise<void> {
  const db = getAdminDb()
  const payload = omitUndefined({
    ...data,
    updatedAt: new Date(),
  })
  await db.collection('incidentReports').doc(reportId).update(payload)
}

export async function uploadBufferToStorage(
  buffer: Buffer,
  storagePath: string,
  contentType: string
): Promise<{ storagePath: string; downloadUrl: string }> {
  const bucket = getBucket()
  const file = bucket.file(storagePath)
  const token = randomUUID()

  await file.save(buffer, {
    resumable: false,
    contentType,
    metadata: {
      contentType,
      metadata: {
        firebaseStorageDownloadTokens: token,
      },
    },
  })

  const downloadUrl = `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(storagePath)}?alt=media&token=${token}`
  return { storagePath, downloadUrl }
}

