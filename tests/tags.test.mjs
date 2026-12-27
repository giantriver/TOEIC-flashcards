import test from 'node:test'
import assert from 'node:assert/strict'
import { changeTags, matchesSearch, readTags, tagsFor } from '../src/lib/tags.ts'

const blue = { id: 'a', name: '帕克英文', color: 'blue' }
const green = { id: 'b', name: 'Part 5', color: 'green' }
const tags = [blue, green]

test('legacy, invalid and deleted labels do not appear in a note', () => {
  assert.deepEqual(readTags(undefined), [])
  assert.deepEqual(readTags([null, blue, { ...green, color: 'bogus' }]), [blue])
  assert.deepEqual(tagsFor([], tags), [])
  assert.deepEqual(tagsFor(['a'], changeTags(tags, blue, 'remove')), [])
})

test('a renamed tag keeps its id across notes and other labels survive deletion', () => {
  const renamed = { ...blue, name: '教材', color: 'rose' }
  const updated = changeTags(tags, renamed, 'edit')
  assert.deepEqual(tagsFor(['a'], updated), [renamed])
  assert.deepEqual(tagsFor(['a','b'], updated), [renamed, green])
  assert.deepEqual(tagsFor(['a','b'], changeTags(updated, renamed, 'remove')), [green])
})

test('create trims names, duplicate and blank names are rejected', () => {
  assert.deepEqual(changeTags([], { ...green, name: ' Part 5 ' }, 'create'), [green])
  assert.throws(() => changeTags(tags, { ...blue, name: 'ＰＡＲＴ 5' }, 'edit'))
  assert.throws(() => changeTags(tags, { ...blue, name: ' ' }, 'create'))
})

test('search matches title, tag and content without case or width sensitivity', () => {
  const note = { title: '常考片語', content: '**Regardless of**' }
  for (const query of ['片語', '帕克', ' Ｐａｒｔ ', 'regardless', '']) {
    assert.ok(matchesSearch(note, tags, query))
  }
  assert.equal(matchesSearch(note, [], '帕克'), false)
})
