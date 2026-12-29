<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import SpeechTools from '@/components/SpeechTools.vue'
import type { Flashcard } from '@/types/flashcard'
import { buildQuestions, shuffled } from '@/lib/quiz'

const props = defineProps<{ cards: Flashcard[]; loadStarred: () => Promise<Set<string>> }>()
const pool = buildQuestions(props.cards)
const scope = ref<typeof pool>([])
const loading = ref(false)
const message = ref('')
let advanceTimer: number | undefined
onBeforeUnmount(() => window.clearTimeout(advanceTimer))

async function chooseScope(starredOnly: boolean) {
  message.value = ''
  if (!starredOnly) {
    scope.value = pool
  } else {
    loading.value = true
    try {
      const ids = await props.loadStarred()
      // Keep distractors from the full deck even when only one card is starred.
      scope.value = buildQuestions(props.cards, ids)
      if (!scope.value.length) {
        message.value = '沒有可出題的待加強單字。請先在複習時標記單字，或選擇全部單字。'
        return
      }
    } catch {
      message.value = '讀取待加強清單失敗，請重試或選擇全部單字。'
      return
    } finally {
      loading.value = false
    }
  }
  start(scope.value)
}

const questions = ref<typeof pool>([])
const mistakes = ref<typeof pool>([])
const index = ref(0)
const selected = ref('')
const current = computed(() => questions.value[index.value])

function start(source: typeof pool) {
  questions.value = shuffled(source).map(q => ({ ...q, options: shuffled(q.options) }))
  mistakes.value = []
  index.value = 0
  selected.value = ''
}

function answer(option: string) {
  if (selected.value) return
  selected.value = option
  if (option === current.value.card.meaning) {
    advanceTimer = window.setTimeout(next, 350)
  } else {
    mistakes.value.push(current.value)
  }
}

function next() {
  index.value++
  selected.value = ''
}

</script>

<template>
  <section class="quiz" aria-label="單字測驗">
    <p v-if="!pool.length">至少需要兩個不同的英文單字和不同的中文釋義才能出題。</p>
    <template v-else-if="!scope.length">
      <h2>選擇測驗範圍</h2>
      <button class="button button-quiz button-large" :disabled="loading" @click="chooseScope(false)">全部單字</button>
      <button class="button button-outline button-large" :disabled="loading" @click="chooseScope(true)">待加強單字</button>
      <p role="status">{{ loading ? '讀取待加強清單中…' : message }}</p>
    </template>
    <template v-else-if="current">
      <SpeechTools mode="quiz" :text="current.card.front" :card-id="current.card.id">
        <p class="eyebrow">第 {{ index + 1 }} / {{ questions.length }} 題</p>
      </SpeechTools>
      <progress :value="index + (selected ? 1 : 0)" :max="questions.length" aria-label="作答進度" />
      <h2 aria-live="polite">{{ current.card.front }} <small>{{ current.card.partOfSpeech }}</small></h2>
      <p v-if="current.card.source" class="instruction">{{ current.card.source }}</p>
      <p class="instruction">請選出正確的中文意思</p>
      <button v-for="option in current.options" :key="option" class="button button-outline choice"
        :disabled="!!selected" :class="{ correct: selected && option === current.card.meaning,
          wrong: selected === option && option !== current.card.meaning }" @click="answer(option)">
        {{ option }}
      </button>
      <div role="status">
        <template v-if="selected">
          {{ selected === current.card.meaning ? '答對了！' : '答錯了，正解是「' + current.card.meaning + '」。' }}
          <p v-if="selected !== current.card.meaning && current.card.notes.length">{{ current.card.notes.join(' · ') }}</p>
        </template>
      </div>
      <button v-if="selected && selected !== current.card.meaning" class="button button-primary" @click="next">
        {{ index + 1 === questions.length ? '查看成績' : '下一題' }}
      </button>
    </template>
    <template v-else>
      <h2>答對 {{ questions.length - mistakes.length }} / {{ questions.length }} 題</h2>
      <p>{{ mistakes.length ? '錯題回顧' : '全部答對了！' }}</p>
      <div v-for="{ card } in mistakes" :key="card.id"><strong>{{ card.front }}</strong> {{ card.partOfSpeech }} · {{ card.meaning }}</div>
      <button v-if="mistakes.length" class="button button-primary" @click="start(mistakes)">重測錯題</button>
      <button class="button button-outline" @click="start(scope)">重新測驗相同範圍</button>
      <button class="button button-quiet" @click="scope = []">重新選擇範圍</button>
    </template>
  </section>
</template>

<style scoped>
.quiz { max-width: 620px; margin: auto; padding: clamp(16px, 4vw, 36px); background: white; border: 1px solid #d5dfdd; border-radius: 12px; display: grid; gap: 12px; overflow-wrap: anywhere; }
.quiz p { margin: 0; }
progress { width: 100%; height: 8px; accent-color: #176b87; }
h2 { text-align: center; font-size: 1.8rem; margin: 12px 0; }
.instruction { color: var(--muted); font-size: .88rem; text-align: center; }
small { font-size: 1rem; color: #587078; }
.choice { min-height: 48px; }
.choice:disabled { cursor: default; opacity: 1; }
.correct { background: #e2f6ed; border-color: #21835c; color: #12553b; }
.wrong { background: #fff0ef; border-color: #bd4a4a; color: #a63838; }
</style>
