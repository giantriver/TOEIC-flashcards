import test from 'node:test'
import assert from 'node:assert/strict'
import { groupDays, groupTags, localDay, noteName, studyDay, studyCards } from '../src/lib/library.ts'
import { parseFlashcards } from '../src/lib/flashcardParser.ts'
import { buildQuestions } from '../src/lib/quiz.ts'
import { starredCards } from '../src/lib/reviewProgress.ts'
import { tagsFor } from '../src/lib/tags.ts'

const older = { id: 'a', title: '1228-29', studyDate: '2026-12-29' }
const recent = { id: 'b', title: '', studyDate: '2027-01-01' }

test('titles are optional and old numeric names stay untouched', () => {
  assert.equal(noteName(older), '1228-29')
  assert.equal(noteName(recent), '2027/01/01')
  assert.equal(noteName({ ...recent, title: '  ', studyDate: '2027-02-28' }), '2027/02/28')
})

test('study dates use local calendar days and sort independently from updates', () => {
  const d = new Date(2026, 11, 29, 0, 5)
  assert.equal(localDay(d), '2026-12-29')
  assert.equal(studyDay(undefined, d), '2026-12-29')
  assert.equal(studyDay('2025-02-29', d), '2026-12-29')
  assert.equal(studyDay('2024-02-29', d), '2024-02-29')
  const rows = [older, recent, older].map(note => ({ note }))
  assert.deepEqual(groupDays(rows), [[recent.studyDate, [rows[1]]], [older.studyDate, [rows[0], rows[2]]]])
})

test('multi-tag notes stay shared, old or deleted tags go to uncategorized', () => {
  const tags = [{ id:'a' }, { id:'b' }]
  const rows = [['a','b'], ['removed'], []].map(ids => ({ labels: tagsFor(ids, tags) }))
  const groups = groupTags(rows, tags)
  assert.equal(groups[0].rows[0], groups[1].rows[0])
  assert.deepEqual(groups[2].rows, [rows[1], rows[2]])
})

const first = studyCards(older, parseFlashcards('- **bank** `n.` 銀行 > open an account\n- **fare** `n.` 車資'))
const second = studyCards(recent, parseFlashcards('- **Bank** `n.` 河岸 > river bank\n- **fare** `n.` 車資 > bus fare'))
const deck = [...first, ...second]

test('identical vocabulary in separate notes has independent progress and examples', () => {
  assert.equal(first[1].originalId, second[1].originalId)
  assert.notEqual(first[1].id, second[1].id)
  const stars = new Set([second[1].id])
  assert.deepEqual(starredCards(deck, stars), [second[1]])
  const questions = buildQuestions(deck, stars)
  assert.equal(questions.length, 1)
  assert.equal(questions[0].card.source, '2027/01/01')
  assert.deepEqual(questions[0].card.notes, ['bus fare'])
})

test('combined quizzes retain both meanings while excluding other answers for the same word', () => {
  const questions = buildQuestions(deck)
  assert.equal(questions.length, 3)
  assert.deepEqual(questions[0].options, ['銀行', '車資'])
  assert.deepEqual(questions[2].options, ['河岸', '車資'])
  assert.deepEqual(buildQuestions(deck, new Set([first[0].id]))[0].options, ['銀行','車資'])
})
