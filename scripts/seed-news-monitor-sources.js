const admin = require('firebase-admin')
const fs = require('fs')
const path = require('path')

const SEED_NEWS_SOURCES = [
  {
    id: 'cite-zimbabwe',
    publisherName: 'CITE Zimbabwe',
    homepageUrl: 'https://cite.org.zw/',
    feedOrSectionUrl: 'https://cite.org.zw/',
    ingestionMethod: 'manual',
    notes: 'Confirm RSS or permitted article listing before enabling.',
  },
  {
    id: 'tellzim',
    publisherName: 'TellZim News',
    homepageUrl: 'https://tellzim.com/',
    feedOrSectionUrl: 'https://tellzim.com/',
    ingestionMethod: 'manual',
    notes: 'Confirm RSS or permitted article listing before enabling.',
  },
  {
    id: 'newsday',
    publisherName: 'NewsDay',
    homepageUrl: 'https://www.newsday.co.zw/',
    feedOrSectionUrl: 'https://www.newsday.co.zw/',
    ingestionMethod: 'manual',
    notes: 'Confirm RSS or permitted article listing before enabling.',
  },
  {
    id: 'herald',
    publisherName: 'The Herald',
    homepageUrl: 'https://www.heraldonline.co.zw/',
    feedOrSectionUrl: 'https://www.heraldonline.co.zw/',
    ingestionMethod: 'manual',
    notes: 'May overlap with Chronicle / Sunday News. Confirm feed before enabling.',
  },
  {
    id: 'southern-eye',
    publisherName: 'The Southern Eye',
    homepageUrl: 'https://www.southerneye.co.zw/',
    feedOrSectionUrl: 'https://www.southerneye.co.zw/',
    ingestionMethod: 'manual',
    notes: 'Confirm RSS or permitted article listing before enabling.',
  },
  {
    id: 'masvingo-mirror',
    publisherName: 'Masvingo Mirror',
    homepageUrl: 'https://masvingomirror.com/',
    feedOrSectionUrl: 'https://masvingomirror.com/',
    ingestionMethod: 'manual',
    notes: 'Confirm RSS or permitted article listing before enabling.',
  },
  {
    id: 'chronicle',
    publisherName: 'The Chronicle',
    homepageUrl: 'https://www.heraldonline.co.zw/',
    feedOrSectionUrl: 'https://www.heraldonline.co.zw/',
    ingestionMethod: 'manual',
    notes: 'Discover under Chronicle on heraldonline.co.zw. Overlaps with Herald.',
  },
  {
    id: 'sunday-news',
    publisherName: 'Sunday News',
    homepageUrl: 'https://www.heraldonline.co.zw/sundaynews/',
    feedOrSectionUrl: 'https://www.heraldonline.co.zw/sundaynews/',
    ingestionMethod: 'manual',
    notes: 'May overlap with Herald / Chronicle. Confirm feed before enabling.',
  },
  {
    id: '263chat',
    publisherName: '263Chat',
    homepageUrl: 'https://www.263chat.com/',
    feedOrSectionUrl: 'https://www.263chat.com/',
    ingestionMethod: 'manual',
    notes: 'Confirm RSS or permitted article listing before enabling.',
  },
  {
    id: 'news-co-zw-council',
    publisherName: 'News.co.zw',
    homepageUrl: 'https://news.co.zw/',
    feedOrSectionUrl: 'https://news.co.zw/topics/council',
    ingestionMethod: 'manual',
    notes: 'Council topic page. Confirm RSS or permitted listing before enabling.',
  },
]

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), '.env.local')
  if (!fs.existsSync(envPath)) return

  const raw = fs.readFileSync(envPath, 'utf8')
  const serviceAccountMatch = raw.match(/FIREBASE_SERVICE_ACCOUNT_KEY=(\{[\s\S]*?\n\})/)
  if (serviceAccountMatch && !process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
    process.env.FIREBASE_SERVICE_ACCOUNT_KEY = serviceAccountMatch[1]
  }

  for (const line of raw.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    if (trimmed.startsWith('FIREBASE_SERVICE_ACCOUNT_KEY=')) continue
    const idx = trimmed.indexOf('=')
    if (idx <= 0) continue
    const key = trimmed.slice(0, idx).trim()
    const value = trimmed.slice(idx + 1)
    if (!process.env[key]) process.env[key] = value
  }
}

function getServiceAccount() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_KEY
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw)
    if (parsed.private_key) parsed.private_key = parsed.private_key.replace(/\\n/g, '\n')
    return parsed
  } catch (error) {
    console.error('Invalid FIREBASE_SERVICE_ACCOUNT_KEY JSON:', error.message)
    return null
  }
}

function initAdmin() {
  if (admin.apps.length > 0) return admin.app()
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
  if (!projectId) throw new Error('NEXT_PUBLIC_FIREBASE_PROJECT_ID is not set')
  const serviceAccount = getServiceAccount()
  if (serviceAccount) {
    return admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
      projectId,
    })
  }
  return admin.initializeApp({
    credential: admin.credential.applicationDefault(),
    projectId,
  })
}

async function main() {
  loadEnvLocal()
  initAdmin()
  const db = admin.firestore()
  let created = 0
  let skipped = 0

  for (const seed of SEED_NEWS_SOURCES) {
    const ref = db.collection('newsMonitorSources').doc(seed.id)
    const existing = await ref.get()
    if (existing.exists) {
      skipped += 1
      console.log(`skip  ${seed.id}`)
      continue
    }
    const now = new Date()
    await ref.set({
      id: seed.id,
      publisherName: seed.publisherName,
      homepageUrl: seed.homepageUrl,
      feedOrSectionUrl: seed.feedOrSectionUrl,
      ingestionMethod: seed.ingestionMethod,
      enabled: false,
      notes: seed.notes || null,
      lastSuccessfulCheckAt: null,
      lastError: null,
      createdAt: now,
      updatedAt: now,
    })
    created += 1
    console.log(`create ${seed.id}`)
  }

  console.log(`\nDone. created=${created} skipped=${skipped}`)
  console.log('All sources are disabled until a usable RSS feed is confirmed.')
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
