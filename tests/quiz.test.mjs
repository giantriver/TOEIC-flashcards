import test from 'node:test'
import assert from 'node:assert/strict'
import { buildQuestions } from '../src/lib/quiz.ts'
import { parseFlashcards } from '../src/lib/flashcardParser.ts'

const questions = (...pairs) => buildQuestions(parseFlashcards(
  pairs.map(pair => '- **' + pair[0] + '** `n.` ' + pair[1]).join('\n')
))

test('skip incomplete or insufficient cards', () => {
  assert.deepEqual(questions(['fare', '票價'], ['price', '票價'], ['rate', '']), [])
})

test('exclude other meanings and duplicate cards', () => {
  const result = questions(['bank', '銀行'], ['bank', '銀行'], ['Bank', '河岸'], ['fare', '票價'])
  assert.equal(result.length, 3)
  assert.deepEqual(result[0].options, ['銀行', '票價'])
})

test('each question has four distinct choices including its answer', () => {
  const result = questions(['a','甲'], ['b','乙'], ['c','丙'], ['d','丁'], ['e','戊'])
  assert.equal(result.length, 5)
  for (const { card, options } of result) {
    assert.equal(new Set(options).size, 4)
    assert.ok(options.includes(card.meaning))
  }
})
