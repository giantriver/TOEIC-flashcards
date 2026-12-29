import type { Note } from '@/types/note'
import type { Tag } from './tags'
import type { Flashcard } from '@/types/flashcard'

// Calendar days are local dates, never UTC instants.
export function localDay(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(n => String(n).padStart(2, '0')).join('-')
}

export function studyDay(value: unknown, fallback?: Date) {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && localDay(new Date(value + 'T12:00:00')) === value) return value
  return localDay(fallback)
}

export function displayDay(day: string) {
  return day.replace(/-/g, '/')
}

export function noteName(note: Pick<Note, 'title' | 'studyDate'>) {
  return note.title.trim() || displayDay(note.studyDate)
}

export function groupDays<T extends { note: Note }>(rows: T[]) {
  const days = new Map<string, T[]>()
  for (const row of rows) {
    const date = row.note.studyDate
    if (!days.has(date)) days.set(date, [])
    days.get(date)!.push(row)
  }
  return [...days].sort(([a], [b]) => b.localeCompare(a))
}

export const uncategorized: Tag = { id: 'none', color: 'slate', name: '未分類' }

export function groupTags<T extends { labels: Tag[] }>(rows: T[], tags: Tag[]) {
  const groups = [...tags, uncategorized].map(tag => ({ tag, rows: [] as T[] }))
  const byId = new Map(groups.map(group => [group.tag.id, group.rows]))
  for (const row of rows) {
    for (const tag of row.labels.length ? row.labels : [uncategorized]) {
      byId.get(tag.id)?.push(row)
    }
  }
  return groups
}

// Only scope IDs in memory. Firebase still uses the original per-note IDs.
export function studyCards(note: Note, cards: Flashcard[]) {
  return cards.map(card => ({
    ...card, id: note.id + ':' + card.id, originalId: card.id,
    noteId: note.id, source: noteName(note),
  }))
}

export type StudyCard = ReturnType<typeof studyCards>[number]
