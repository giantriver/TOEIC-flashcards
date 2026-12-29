import type { Flashcard } from '@/types/flashcard'

export function shuffled<T>(items: T[]) {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

export function wordKey(value: string) {
  return value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase()
}

export function buildQuestions(cards: Flashcard[], eligible?: ReadonlySet<string>) {
  const valid = cards.filter(card => card.front && card.meaning)
  const meanings = shuffled([...new Map(valid.map(c => [wordKey(c.meaning), c.meaning])).values()])
  const byWord = new Map<string, Set<string>>()
  const unique = new Map<string, Flashcard>()
  for (const card of valid) {
    const word = wordKey(card.front)
    if (!byWord.has(word)) byWord.set(word, new Set())
    byWord.get(word)!.add(wordKey(card.meaning))
    // Match stars at their source before merging identical questions.
    if (!eligible || eligible.has(card.id)) {
      unique.set(JSON.stringify([word, wordKey(card.partOfSpeech), wordKey(card.meaning)]), card)
    }
  }

  return [...unique.values()].flatMap(card => {
    // Never offer another recorded meaning of the same word as a wrong answer.
    const accepted = byWord.get(wordKey(card.front))!
    if (accepted.size === meanings.length) return []
    // Sample a shuffled pool without copying a large combined deck for every card.
    const options = [card.meaning]
    const start = Math.floor(Math.random() * meanings.length)
    for (let i = 0; i < meanings.length && options.length < 4; i++) {
      const value = meanings[(start + i) % meanings.length]
      if (!accepted.has(wordKey(value))) options.push(value)
    }
    return [{ card, options }]
  })
}
