import { onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { chooseVoice, englishVoices, type Preferences } from '@/lib/speech'

export function useSpeech() {
  const synth = window.speechSynthesis
  const supported = !!synth && typeof window.SpeechSynthesisUtterance === 'function'
  const voices = shallowRef<SpeechSynthesisVoice[]>([])
  const playing = ref(false)
  const error = ref('')
  let active: SpeechSynthesisUtterance | undefined
  let pending: (() => void) | undefined
  let timeout: number | undefined

  function refresh() {
    if (!supported) return
    voices.value = englishVoices(synth.getVoices())
    if (voices.value.length) pending?.()
  }

  function stop() {
    pending = undefined
    const wasPlaying = !!active
    active = undefined
    window.clearTimeout(timeout)
    playing.value = false
    error.value = ''
    if (wasPlaying) synth.cancel()
  }

  function play(text: string, prefs: Preferences) {
    stop()
    if (!supported) {
      error.value = '此瀏覽器不支援朗讀，請改用 Chrome 或 Safari。'
      return
    }
    if (!text.trim()) return
    try {
      refresh()
      const utterance = new SpeechSynthesisUtterance(text.trim())
      const voice = chooseVoice(voices.value, prefs)
      if (voice) utterance.voice = voice
      utterance.lang = voice?.lang.replace(/_/g, '-') || prefs.accent
      utterance.rate = prefs.rate
      active = utterance
      // Ignore late callbacks from a cancelled card or preview.
      utterance.onstart = () => {
        if (active === utterance) window.clearTimeout(timeout)
      }
      utterance.onend = () => {
        if (active !== utterance) return
        active = undefined
        playing.value = false
        window.clearTimeout(timeout)
      }
      utterance.onerror = event => {
        if (active !== utterance) return
        active = undefined
        playing.value = false
        window.clearTimeout(timeout)
        if (event.error === 'not-allowed') error.value = '瀏覽器限制自動播放，請點一下喇叭。'
        else if (event.error === 'network') error.value = '語音服務無法連線，請改用裝置語音。'
        else error.value = '朗讀失敗，請更換語音或確認裝置已安裝英文語音。'
      }
      playing.value = true
      timeout = window.setTimeout(() => {
        stop()
        error.value = '語音尚未就緒，請點喇叭重試或更換語音。'
      }, 8000)
      synth.speak(utterance)
    } catch {
      stop()
      error.value = '無法朗讀，請檢查瀏覽器語音設定。'
    }
  }

  // Chromium can populate getVoices asynchronously on the first page load.
  function autoplay(text: string, prefs: Preferences) {
    if (!supported || document.hidden) return
    if (voices.value.length) return play(text, prefs)
    pending = () => play(text, prefs)
    timeout = window.setTimeout(pending, 750)
  }

  function pauseWhenHidden() {
    if (document.hidden) stop()
  }
  onMounted(() => {
    refresh()
    synth?.addEventListener('voiceschanged', refresh)
    document.addEventListener('visibilitychange', pauseWhenHidden)
  })
  onBeforeUnmount(() => {
    synth?.removeEventListener('voiceschanged', refresh)
    document.removeEventListener('visibilitychange', pauseWhenHidden)
    stop()
  })
  return { supported, voices, playing, error, refresh, play, autoplay, stop }
}
