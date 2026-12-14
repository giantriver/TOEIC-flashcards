import type { Flashcard } from '@/types/flashcard'

export function shuffled<T>(items: T[]) {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

export function buildQuestions(cards: Flashcard[]) {
  const valid = cards.filter(card => card.front && card.meaning)
  const meanings = new Set(valid.map(card => card.meaning))
  const byWord = new Map<string, Set<string>>()
  const unique = new Map<string, Flashcard>()
  for (const card of valid) {
    const word = card.front.toLowerCase()
    if (!byWord.has(word)) byWord.set(word, new Set())
    byWord.get(word)!.add(card.meaning)
    unique.set(card.id, card)
  }

  return [...unique.values()].flatMap(card => {
    // Never offer another recorded meaning of the same word as a wrong answer.
    const accepted = byWord.get(card.front.toLowerCase())!
    const alternatives = [...meanings].filter(value => !accepted.has(value))
    if (!alternatives.length) return []
    return [{ card, options: [card.meaning, ...shuffled(alternatives).slice(0, 3)] }]
  })
}
