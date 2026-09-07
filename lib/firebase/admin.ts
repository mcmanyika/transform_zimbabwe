import { App, applicationDefault, cert, getApps, initializeApp } from 'firebase-admin/app'
import { getStorage } from 'firebase-admin/storage'
import { randomUUID } from 'crypto'

let adminApp: App | null = null

function getServiceAccount() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_KEY
  if (!raw) return null

  try {
    const parsed = JSON.parse(raw)
    if (parsed.private_key) {
      parsed.private_key = parsed.private_key.replace(/\\n/g, '\n')
    }
    return parsed
  } catch (error) {
    console.error('Invalid FIREBASE_SERVICE_ACCOUNT_KEY JSON:', error)
    return null
  }
}

function getAdminApp(): App {
  if (adminApp) return adminApp
  if (getApps().length > 0) {
    adminApp = getApps()[0]!
    return adminApp
  }

  const serviceAccount = getServiceAccount()
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
  const storageBucket = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET

  if (serviceAccount) {
    adminApp = initializeApp({
      credential: cert(serviceAccount),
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
 */
export async function createNewsletterSubscriptionAdmin(email: string, userId?: string | null): Promise<string> {
  const db = getAdminDb()
  const normalized = (email || '').trim().toLowerCase()
  if (!normalized || !normalized.includes('@')) {
    throw new Error('Valid email is required')
  }

  const existing = await db
    .collection('newsletterSubscriptions')
    .where('email', '==', normalized)
    .limit(1)
    .get()

  const now = new Date()

  if (!existing.empty) {
    const docRef = existing.docs[0]!.ref
    await docRef.set(
      {
        subscribed: true,
        updatedAt: now,
        userId: userId || null,
      },
      { merge: true }
    )
    return existing.docs[0]!.id
  }

  const docRef = db.collection('newsletterSubscriptions').doc()
  await docRef.set({
    id: docRef.id,
    email: normalized,
    userId: userId || null,
    subscribed: true,
    createdAt: now,
    updatedAt: now,
  })
  return docRef.id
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

