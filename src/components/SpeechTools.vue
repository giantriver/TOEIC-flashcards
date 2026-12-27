<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { chooseVoice, speechKey, speechPreferences, voiceKey } from '@/lib/speech'
import { useSpeech } from '@/composables/useSpeech'
import Icon from './Icon.vue'

const props = defineProps<{ text: string; cardId: string; mode: 'review' | 'quiz' }>()
const { supported, voices, playing, error, refresh, play, autoplay, stop } = useSpeech()
const prefs = ref(speechPreferences(null))
const storageWarning = ref('')
try {
  prefs.value = speechPreferences(JSON.parse(localStorage.getItem(speechKey) ?? 'null'))
} catch {
  storageWarning.value = '無法讀取本機設定，已使用預設語音。'
}
const dialog = ref<HTMLDialogElement>()
const draft = ref({ ...prefs.value })
const sample = ref('')
const previewVoice = computed(() => chooseVoice(voices.value, draft.value))
const message = computed(() => error.value || storageWarning.value)

function openSettings() {
  stop()
  refresh()
  draft.value = { ...prefs.value }
  if (!voices.value.some(v => voiceKey(v) === draft.value.voice)) draft.value.voice = ''
  sample.value = props.text
  dialog.value?.showModal()
}

function save() {
  prefs.value = { ...draft.value }
  try {
    localStorage.setItem(speechKey, JSON.stringify(prefs.value))
    storageWarning.value = ''
  } catch {
    storageWarning.value = '瀏覽器無法儲存設定，本次練習仍可使用。'
  }
  dialog.value?.close()
}

function changeCard() {
  stop()
  if (dialog.value?.open) dialog.value.close()
  if (prefs.value[props.mode]) autoplay(props.text, prefs.value)
}
onMounted(changeCard)
watch(() => props.cardId, changeCard)
</script>

<template>
  <div class="speech-tools" :class="{ 'review-speech': mode === 'review' }">
    <div class="speech-pair">
      <button type="button" class="listen" :class="{ playing }" :aria-label="'朗讀 ' + text"
        title="朗讀英文" @click="play(text, prefs)">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
          <path d="M3 9h4l5-4v14l-5-4H3z" />
          <path class="wave" d="M16 9a5 5 0 0 1 0 6M19 6a9 9 0 0 1 0 12" />
        </svg>
      </button>
      <button type="button" aria-label="語音設定" title="語音設定" aria-haspopup="dialog" @click="openSettings">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
          <path d="M3 7h4m5 0h9M3 17h9m5 0h4" />
          <circle cx="9.5" cy="7" r="2.5" /><circle cx="14.5" cy="17" r="2.5" />
        </svg>
      </button>
    </div>
    <slot />
    <span v-if="message" class="speech-message" role="status">{{ message }}</span>
  </div>

  <Teleport to="body">
    <dialog ref="dialog" class="tag-dialog speech-dialog" aria-labelledby="speech-title" @close="stop" @click.self="dialog?.close()">
      <form class="sheet" @submit.prevent="save">
        <header>
          <h2 id="speech-title">語音設定</h2>
          <button type="button" class="icon-button" aria-label="關閉" @click="dialog?.close()"><Icon name="close" /></button>
        </header>
        <p v-if="!supported" role="alert">此瀏覽器不支援朗讀，請改用 Chrome 或 Safari。</p>
        <template v-else>
          <label>英文語音
            <select v-model="draft.voice" @change="stop">
              <option value="">自動選擇</option>
              <option v-for="voice in voices" :key="voiceKey(voice)" :value="voiceKey(voice)">
                {{ voice.name }} · {{ voice.lang }}{{ voice.localService ? ' · 本機' : ' · 線上' }}
              </option>
            </select>
          </label>
          <div v-if="!draft.voice" class="accents" role="group" aria-label="優先口音">
            <button type="button" :aria-pressed="draft.accent === 'en-US'" @click="stop(); draft.accent = 'en-US'">優先美式</button>
            <button type="button" :aria-pressed="draft.accent === 'en-GB'" @click="stop(); draft.accent = 'en-GB'">優先英式</button>
          </div>
          <p class="voice-info">{{ previewVoice ? '使用 ' + previewVoice.name : '尚未取得英文語音清單，將嘗試系統預設發音。' }}</p>
          <label>語速 <output>{{ draft.rate.toFixed(1) }} 倍</output>
            <input v-model.number="draft.rate" aria-label="語速" type="range" min="0.6" max="1.3" step="0.1" @input="stop" />
          </label>
          <div class="sample">
            <input v-model="sample" aria-label="試聽文字" placeholder="輸入英文試聽" maxlength="250" />
            <button type="button" class="button button-outline" :disabled="!sample.trim()" @click="playing ? stop() : play(sample, draft)">{{ playing ? '停止' : '試聽' }}</button>
          </div>
          <p v-if="error" role="alert" class="form-error">{{ error }}</p>
          <div>
            <label class="auto">切換字卡時自動朗讀<input v-model="draft.review" type="checkbox" /></label>
            <label class="auto">測驗出題時自動朗讀<input v-model="draft.quiz" type="checkbox" /></label>
          </div>
          <p class="voice-info">設定只存在此瀏覽器。線上語音可能會將朗讀文字傳給語音服務商。</p>
          <button class="button button-primary">儲存設定</button>
        </template>
      </form>
    </dialog>
  </Teleport>
</template>

<style scoped>
.speech-tools { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.speech-pair { display: flex; }
.speech-pair button, .accents button { display: grid; place-items: center; min-height: 44px; min-width: 44px; background: white; color: var(--ink); border: 1px solid #b8c8c7; border-radius: 0 10px 10px 0; }
.speech-pair .listen, .accents button:first-child { border-radius: 10px 0 0 10px; border-right: none; }
.speech-pair .listen { background: #e5f4fa; min-width: 50px; }
.speech-pair svg { width: 20px; height: 20px; }
.speech-pair .listen svg { width: 24px; height: 24px; }
.speech-pair .playing, .accents button[aria-pressed=true] { background: var(--ink); color: white; }
@media (prefers-reduced-motion: no-preference) {
  .playing .wave { animation: pulse .55s linear infinite alternate; }
}
@keyframes pulse { to { opacity: .25; } }
.speech-message { flex-basis: 100%; color: #973535; font-size: .86rem; text-align: left; }
.speech-dialog label { font-weight: 600; }
.speech-dialog select { width: 100%; min-height: 44px; margin-top: 8px; padding: 8px; border: 1px solid #cedce5; border-radius: 10px; font: inherit; background: white; color: inherit; }
.accents, .sample { display: grid; grid-template-columns: 1fr 1fr; }
.sample { grid-template-columns: minmax(0,1fr) auto; gap: 8px; }
.sample input { min-width: 0; min-height: 44px; color: inherit; }
.voice-info { color: var(--muted); font-size: .87rem; line-height: 1.5; overflow-wrap: anywhere; }
output { float: right; color: var(--ink); font-variant-numeric: tabular-nums; }
.auto { display: flex; align-items: center; justify-content: space-between; min-height: 44px; }
.speech-dialog input:is([type=range],[type=checkbox]) { min-height: 0; accent-color: var(--ink); padding: 0; margin: 0; height: 30px; }
.speech-dialog input[type=checkbox] { width: 22px; height: 22px; }
</style>
