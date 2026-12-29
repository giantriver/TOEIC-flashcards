<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Flashcard from '@/components/Flashcard.vue'
import { useAuth } from '@/composables/useAuth'
import { getNote, getNotes } from '@/composables/useNotes'
import { readProgress, setCardStarred } from '@/composables/useReviewProgress'
import { starredCards } from '@/lib/reviewProgress'
import { parseFlashcards } from '@/lib/flashcardParser'
import { wordKey } from '@/lib/quiz'
import Quiz from '@/components/Quiz.vue'
import { getTags } from '@/composables/useTags'
import { tagsFor } from '@/lib/tags'
import { groupTags, noteName, studyCards, type StudyCard } from '@/lib/library'

const route = useRoute()
const router = useRouter()
const { user } = useAuth()
const title = ref('')
const allCards = ref<StudyCard[]>([])
const reviewMode = ref<'all' | 'starred'>('all')
const starredCardIds = ref(new Set<string>())
const index = ref(0)
const flipped = ref(false)
const savingStar = ref(false)
const loading = ref(true)
const error = ref('')
const id = String(route.params.id ?? '')
const tagId = String(route.params.tagId ?? '')
const quiz = route.params.activity === 'quiz'
const back = tagId
  ? { name: 'notes', query: { tag: tagId } }
  : { name: 'note-detail', params: { id }, query: { tag: route.query.tag } }
const starredDeck = computed(() => starredCards(allCards.value, starredCardIds.value))
const cards = computed(() => reviewMode.value === 'all' ? allCards.value : starredDeck.value)
const currentCard = computed(() => cards.value[index.value])
const related = computed(() => {
  const current = currentCard.value
  if (!current || !flipped.value) return []
  const word = wordKey(current.front)
  return allCards.value.filter(card => card !== current && wordKey(card.front) === word
    && (card.originalId !== current.originalId || card.notes.join('\n') !== current.notes.join('\n')))
})
const isCurrentStarred = computed(() => currentCard.value ? starredCardIds.value.has(currentCard.value.id) : false)

function move(step: number) {
  if (!cards.value.length) return
  index.value = (index.value + step + cards.value.length) % cards.value.length
  flipped.value = false
}

function shuffle() {
  for (let position = allCards.value.length - 1; position > 0; position -= 1) {
    const target = Math.floor(Math.random() * (position + 1))
    ;[allCards.value[position], allCards.value[target]] = [allCards.value[target], allCards.value[position]]
  }
  index.value = 0
  flipped.value = false
}

function selectReviewMode(mode: 'all' | 'starred') {
  reviewMode.value = mode
  index.value = 0
  flipped.value = false
}

async function toggleStar() {
  if (!user.value || !currentCard.value || savingStar.value) return
  const { id: cardId, noteId, originalId } = currentCard.value
  const nextStarred = !starredCardIds.value.has(cardId)
  const previous = starredCardIds.value
  const next = new Set(previous)
  nextStarred ? next.add(cardId) : next.delete(cardId)
  starredCardIds.value = next
  // Clamp before rendering: removing the last visible card shrinks the deck immediately.
  if (reviewMode.value === 'starred' && !nextStarred) {
    index.value = Math.min(index.value, Math.max(cards.value.length - 1, 0))
    flipped.value = false
  }
  savingStar.value = true
  error.value = ''

  try {
    await setCardStarred(user.value.uid, noteId, originalId, nextStarred)
  } catch (caught) {
    starredCardIds.value = previous
    error.value = caught instanceof Error ? caught.message : '更新待加強清單失敗。'
  } finally {
    savingStar.value = false
  }
}

function showRelated(event: Event) {
  const panel = event.currentTarget as HTMLDetailsElement
  if (panel.open) panel.scrollIntoView({ block: 'nearest' })
}

function handleKeydown(event: KeyboardEvent) {
  if (event.defaultPrevented || document.querySelector('dialog[open]')) return
  if (event.target instanceof Element && event.target.closest('input, textarea, select, a, button, summary')) return
  if (event.key === 'ArrowLeft') move(-1)
  if (event.key === 'ArrowRight') move(1)
  if (event.key === ' ') {
    event.preventDefault()
    flipped.value = !flipped.value
  }
}

let disposed = false
async function loadStars() {
  if (!user.value) throw new Error('請重新登入')
  const byNote = new Map<string, Set<string>>()
  await readProgress(user.value.uid, allCards.value.map(c => c.noteId), (noteId, ids) => {
    if (ids) byNote.set(noteId, ids)
  }, () => disposed)
  const result = new Set<string>()
  for (const card of allCards.value) {
    const ids = byNote.get(card.noteId)
    if (!ids) throw new Error('待加強清單讀取失敗，請重新整理。')
    if (ids.has(card.originalId)) result.add(card.id)
  }
  return result
}

onMounted(async () => {
  if (!quiz) window.addEventListener('keydown', handleKeydown)
  if (!user.value) return
  const uid = user.value.uid
  try {
    if (tagId) {
      const [notes, tags] = await Promise.all([getNotes(uid), getTags(uid)])
      const rows = notes.map(note => ({ note, labels: tagsFor(note.tagIds, tags) }))
      const group = groupTags(rows, tags).find(g => g.tag.id === tagId)
      if (!group) throw new Error('此標籤已不存在。')
      title.value = group.tag.name
      allCards.value = group.rows.flatMap(({ note }) => studyCards(note, parseFlashcards(note.content)))
    } else {
      const note = await getNote(uid, id)
      if (!note) {
        await router.replace({ name: 'notes' })
        return
      }
      title.value = noteName(note)
      allCards.value = studyCards(note, parseFlashcards(note.content))
    }
    if (!quiz) starredCardIds.value = await loadStars()
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : '讀取牌組失敗。'
  } finally {
    loading.value = false
  }
})

onBeforeUnmount(() => {
  disposed = true
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <section class="review-view">
    <div class="review-header">
      <div>
        <RouterLink class="back-link" :to="back">{{ tagId ? '返回分類' : '返回筆記' }}</RouterLink>
        <h1>{{ title }}{{ tagId ? (quiz ? ' · 綜合測驗' : ' · 綜合複習') : '' }}</h1>
      </div>
      <button v-if="!quiz && allCards.length" class="button button-outline" type="button" @click="shuffle">隨機排序</button>
    </div>
    <p v-if="loading" class="status-message">準備牌組中...</p>
    <p v-else-if="error" class="form-error">{{ error }}</p>
    <div v-else-if="!allCards.length" class="empty-state">
      <h2>找不到可複習的卡片</h2>
      <p>請用 `- **單字** `詞性` 中文意思` 的格式新增單字項目。</p>
      <RouterLink v-if="!tagId" class="button button-primary" :to="{ name: 'note-edit', params: { id } }">編輯筆記</RouterLink>
    </div>
    <Quiz v-else-if="quiz" :cards="allCards" :load-starred="loadStars" />
    <div v-else class="review-stage">
      <div class="review-mode" role="tablist" aria-label="複習範圍">
        <button :class="{ active: reviewMode === 'all' }" type="button" role="tab" @click="selectReviewMode('all')">全部 {{ allCards.length }}</button>
        <button :class="{ active: reviewMode === 'starred' }" type="button" role="tab" @click="selectReviewMode('starred')">待加強 {{ starredDeck.length }}</button>
      </div>
      <div v-if="!cards.length" class="empty-state starred-empty">
        <h2>待加強清單目前是空的</h2>
        <p>在卡片右上角點選星星，即可把答不出來的單字集中複習。</p>
        <button class="button button-primary" type="button" @click="selectReviewMode('all')">回到全部單字</button>
      </div>
      <template v-else>
        <p class="review-count"><span v-if="tagId">{{ currentCard.source }} · </span>{{ index + 1 }} / {{ cards.length }}</p>
        <Flashcard
          :card="currentCard"
          :flipped="flipped"
          :starred="isCurrentStarred"
          :star-disabled="savingStar"
          @flip="flipped = !flipped"
          @toggle-star="toggleStar"
        />
        <div class="review-controls">
          <button class="button button-outline" type="button" @click="move(-1)">上一張</button>
          <button class="button button-primary" type="button" @click="flipped = !flipped">翻面</button>
          <button class="button button-outline" type="button" @click="move(1)">下一張</button>
        </div>
        <details v-if="related.length" :key="currentCard.id" class="related" @toggle="showRelated">
          <summary>同字的其他釋義或例句（{{ related.length }}）</summary>
          <div v-for="(card, i) in related" :key="i">
            <small>{{ card.source }}</small>
            <b>{{ card.partOfSpeech }} {{ card.meaning }}</b>
            <p v-for="(line, j) in card.notes" :key="j">{{ line }}</p>
          </div>
        </details>
      </template>
    </div>
  </section>
</template>

