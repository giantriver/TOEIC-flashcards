import type { Flashcard } from '@/types/flashcard'

export function starredCards<T extends Flashcard>(cards: T[], starredIds: ReadonlySet<string>) {
  return cards.filter(card => starredIds.has(card.id))
}

// A changed definition generates a new card ID. Only transfer a star when
// the same English entry identifies exactly one card in each version.
function uniqueWords(cards: Flashcard[]) {
  const ids = new Map<string, string | null>()
  for (const { front, id } of cards) {
    const word = front.trim().replace(/\s+/g, ' ')
    if (!word) continue
    ids.set(word, ids.has(word) ? null : id)
  }
  return ids
}

export function changedCardIds(before: Flashcard[], after: Flashcard[]) {
  const current = uniqueWords(after)
  const changes: { from: string; to: string }[] = []
  for (const [word, from] of uniqueWords(before)) {
    const to = current.get(word)
    if (from && to && from !== to) changes.push({ from, to })
  }
  return changes
}
