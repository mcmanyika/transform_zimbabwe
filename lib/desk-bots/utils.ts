import type { Timestamp } from 'firebase-admin/firestore'

export function toJsDate(value: unknown): Date | null {
  if (!value) return null
  if (value instanceof Date) return value
  if (typeof value === 'string' || typeof value === 'number') {
    const d = new Date(value)
    return Number.isNaN(d.getTime()) ? null : d
  }
  if (typeof value === 'object' && value !== null && 'toDate' in value) {
    try {
      return (value as Timestamp).toDate()
    } catch {
      return null
    }
  }
  if (typeof value === 'object' && value !== null && '_seconds' in value) {
    const seconds = (value as { _seconds: number })._seconds
    return new Date(seconds * 1000)
  }
  return null
}

export function ageDays(value: unknown, now = new Date()): number {
  const d = toJsDate(value)
  if (!d) return 0
  return Math.max(0, Math.floor((now.getTime() - d.getTime()) / (1000 * 60 * 60 * 24)))
}

export function isOlderThanDays(value: unknown, days: number, now = new Date()): boolean {
  return ageDays(value, now) >= days
}

export function daysUntil(value: unknown, now = new Date()): number | null {
  const d = toJsDate(value)
  if (!d) return null
  return Math.ceil((d.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
}

export function stripHtml(html: string): string {
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
}

export function truncate(text: string, max = 160): string {
  const t = text.trim()
  if (t.length <= max) return t
  return `${t.slice(0, max - 1)}…`
}
