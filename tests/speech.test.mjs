import test from 'node:test'
import assert from 'node:assert/strict'
import { chooseVoice, englishVoices, speechPreferences, voiceKey } from '../src/lib/speech.ts'

const defaults = speechPreferences(null)
const normal = { name: 'US', lang: 'en_US', default: true, voiceURI: '1' }
const natural = { name: 'US Natural', lang: 'en-US', default: false, voiceURI: '2' }
const british = { name: 'UK Enhanced', lang: 'en-GB', default: false, voiceURI: '3' }
const chinese = { name: 'Chinese Premium', lang: 'zh-TW', default: true, voiceURI: '4' }
const voices = [chinese, normal, british, natural]

test('automatic choice prioritizes accent, then voice quality, and supports Android locales', () => {
  assert.deepEqual(englishVoices(voices), [normal, british, natural])
  assert.equal(chooseVoice(voices, defaults), natural)
  assert.equal(chooseVoice([normal, british], defaults), normal)
  assert.equal(chooseVoice(voices, { ...defaults, accent: 'en-GB' }), british)
})

test('manual choice overrides ranking, missing voice falls back to available English', () => {
  const manual = { ...defaults, voice: voiceKey(normal) }
  assert.equal(chooseVoice(voices, manual), normal)
  assert.equal(chooseVoice([british, chinese], manual), british)
  assert.equal(chooseVoice([chinese], manual), undefined)
  assert.equal(chooseVoice([], defaults), undefined)
})

test('invalid saved settings never enable automatic speech', () => {
  assert.deepEqual(defaults, { voice: '', rate: 0.9, accent: 'en-US', review: false, quiz: false })
  assert.deepEqual(speechPreferences({ rate: 42, voice: {}, accent: 'fr', quiz: 'false', review: 1 }), defaults)
  assert.deepEqual(speechPreferences({ rate: 0.8, review: true }), { ...defaults, rate: 0.8, review: true })
})
