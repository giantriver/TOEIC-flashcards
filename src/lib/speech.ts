export const speechKey = 'toeic-flashcards.speech.v1'

export function speechPreferences(value: unknown) {
  const data = value && typeof value === 'object' ? value as Record<string, unknown> : {}
  return {
    voice: typeof data.voice === 'string' ? data.voice : '',
    accent: data.accent === 'en-GB' ? 'en-GB' : 'en-US',
    rate: typeof data.rate === 'number' && data.rate >= 0.6 && data.rate <= 1.3 ? data.rate : 0.9,
    review: data.review === true,
    quiz: data.quiz === true,
  }
}

export type Preferences = ReturnType<typeof speechPreferences>
type Voice = Pick<SpeechSynthesisVoice, 'name' | 'lang' | 'voiceURI' | 'default'>

export function voiceKey(voice: Voice) {
  return JSON.stringify([voice.lang, voice.name, voice.voiceURI])
}

export function englishVoices<T extends Voice>(voices: T[]) {
  return voices.filter(v => /^en([-_]|$)/i.test(v.lang))
}

// The Web Speech API exposes names and locales, but no standardized quality rating.
export function chooseVoice<T extends Voice>(voices: T[], prefs: Preferences): T | undefined {
  const english = englishVoices(voices)
  const explicit = english.find(v => voiceKey(v) === prefs.voice)
  if (explicit) return explicit
  function score(v: Voice) {
    const locale = v.lang.replace(/_/g, '-').toLowerCase()
    const accent = locale === prefs.accent.toLowerCase() || locale.startsWith(prefs.accent.toLowerCase() + '-')
    const quality = /natural|neural|premium|enhanced|wavenet|studio/i.test(v.name) ? 4 : 0
    return (accent ? 8 : 0) + quality + (v.default ? 1 : 0)
  }
  return english.sort((a, b) => score(b) - score(a))[0]
}
