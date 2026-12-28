import test from 'node:test'
import assert from 'node:assert/strict'
import { parseFlashcards } from '../src/lib/flashcardParser.ts'
import { changedCardIds, starredCards } from '../src/lib/reviewProgress.ts'

const parse = (...lines) => parseFlashcards(lines.map(line => '- ' + line).join('\n'))
const word = '**charge** `n.` 費用'
const corrected = '**charge** `n.` 收費'
const verb = '**charge** `v.` 收取'
const other = '**bill** `n.` 帳單'

test('86 current cards and 12 obsolete stars produce zero starred cards', () => {
  const cards = parse(...Array.from({length: 86}, (_, i) => '**term' + i + '** `n.` 中文'))
  const old = parse(...Array.from({length: 12}, (_, i) => '**term' + i + '** `n.` 舊釋義'))
  const stars = new Set(old.map(card => card.id))
  assert.equal(cards.length, 86)
  assert.equal(starredCards(cards, stars).length, 0)
  stars.add(cards[85].id)
  assert.deepEqual(starredCards(cards, stars), [cards[85]])
  stars.delete(cards[85].id)
  assert.equal(starredCards(cards, stars).length, 0)
})

test('a unique word keeps its star when its meaning or part of speech changes', () => {
  for (const edit of [corrected, verb]) {
    const before = parse(word, other)
    const after = parse(other, edit)
    assert.deepEqual(changedCardIds(before, after), [{ from: before[0].id, to: after[1].id }])
  }
})

test('reordering, adding examples or replacing a word does not transfer stars', () => {
  const before = parse(word, other)
  assert.deepEqual(changedCardIds(before, parse(other, word + ' > example')), [])
  assert.deepEqual(changedCardIds(parse(word), parse(other)), [])
  assert.deepEqual(changedCardIds(before, []), [])
})

test('ambiguous homonyms never inherit the wrong star', () => {
  assert.deepEqual(changedCardIds(parse(word, verb), parse(corrected)), [])
  assert.deepEqual(changedCardIds(parse(word), parse(corrected, verb)), [])
  const cards = parse(verb, word)
  assert.deepEqual(starredCards(cards, new Set([cards[0].id])), [cards[0]])
})
