<script lang="ts">
// Search stays in memory, scoped to the signed-in user and current folder.
let previous: { uid: string; search: string; tag: string } | undefined
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuth } from '@/composables/useAuth'
import { getNotes, updateNoteTags } from '@/composables/useNotes'
import { useTags } from '@/composables/useTags'
import { readProgress } from '@/composables/useReviewProgress'
import { matchesSearch, tagsFor } from '@/lib/tags'
import { displayDay, groupDays, groupTags } from '@/lib/library'
import { wordKey } from '@/lib/quiz'
import { parseFlashcards } from '@/lib/flashcardParser'
import NoteCard from '@/components/NoteCard.vue'
import TagDialog from '@/components/TagDialog.vue'
import Icon from '@/components/Icon.vue'
import type { Note } from '@/types/note'

const route = useRoute()
const router = useRouter()
const { user } = useAuth()
const uid = user.value!.uid
const { tags, ready, failed, change } = useTags()
const notes = ref<Note[]>([])
const loading = ref(true)
const error = ref('')
const dialog = ref<Note | 'manage' | null>(null)
const tagId = computed(() => typeof route.query.tag === 'string' ? route.query.tag : '')
const search = ref(previous?.uid === uid && previous.tag === tagId.value ? previous.search : '')
const viewKey = 'toeic-flashcards.library.' + uid
const view = ref<'tags' | 'dates'>('tags')
try {
  if (localStorage.getItem(viewKey) === 'dates') view.value = 'dates'
} catch { /* Storage is optional. */ }

function switchView(next: 'tags' | 'dates') {
  view.value = next
  try { localStorage.setItem(viewKey, next) } catch { /* Keep in memory. */ }
}
watch(tagId, () => { search.value = '' })
watch(search, () => { previous = { uid, search: search.value, tag: tagId.value } })

const entries = computed(() => notes.value.map(note => ({ note, cards: parseFlashcards(note.content) })))
const rows = computed(() => entries.value.map(row => ({ ...row, labels: tagsFor(row.note.tagIds, tags.value) })))
const groups = computed(() => groupTags(rows.value, tags.value))
const counts = computed(() => new Map(groups.value.map(g => [g.tag.id, g.rows.length])))
const active = computed(() => ready.value ? groups.value.find(g => g.tag.id === tagId.value) : undefined)
const showGroups = computed(() => !tagId.value && view.value === 'tags' && !failed.value && !search.value.trim())
const visible = computed(() => (active.value?.rows ?? rows.value).filter(({ note, labels }) =>
  matchesSearch(note, labels, search.value) || displayDay(note.studyDate).includes(search.value.trim())))
const days = computed(() => groupDays(visible.value))
const newNote = computed(() => ({
  name: 'note-new', query: active.value ? { tag: active.value.tag.id } : {},
}))
watch([ready, active, tagId], () => {
  if (ready.value && tagId.value && !active.value) router.replace({ name: 'notes' })
})

const starCounts = ref(new Map<string, number | null>())
let disposed = false
onBeforeUnmount(() => { disposed = true })
async function loadCounts() {
  const cardsById = new Map(entries.value.map(row => [row.note.id, row.cards]))
  const ids = [...cardsById.keys()].filter(id => cardsById.get(id)!.length && !starCounts.value.has(id))
  ids.forEach(id => starCounts.value.set(id, null))
  await readProgress(uid, ids, (id, stars) => {
    if (stars) starCounts.value.set(id, cardsById.get(id)!.filter(card => stars.has(card.id)).length)
    else starCounts.value.set(id, -1)
  }, () => disposed)
}
watch([showGroups, entries], () => { if (showGroups.value) loadCounts() })
const groupInfo = computed(() => groups.value
  .filter(g => g.tag.id !== 'none' || g.rows.length)
  .map(({ tag, rows }) => ({
    tag, rows, words: new Set(rows.flatMap(row => row.cards.map(c => wordKey(c.front)))).size,
  })))
const summaries = computed(() => groupInfo.value.map(({ tag, rows, words }) => {
  const totals = rows.map(row => starCounts.value.get(row.note.id) ?? (row.cards.length ? null : 0))
  const starred = totals.includes(-1) ? '—' : totals.includes(null) ? '…'
    : totals.reduce<number>((sum, count) => sum + (count ?? 0), 0)
  return { tag, starred, size: rows.length, words }
}))

async function apply(ids: string[]) {
  const note = dialog.value
  if (!note || note === 'manage') return
  await updateNoteTags(uid, note.id, ids)
  note.tagIds = ids
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    notes.value = await getNotes(uid)
  } catch {
    error.value = '無法載入筆記，請檢查網路連線。'
  } finally {
    loading.value = false
  }
}
onMounted(load)
</script>

<template>
  <section class="notes-view">
    <RouterLink v-if="active" class="back-link" :to="{ name: 'notes' }">‹ 返回我的筆記</RouterLink>
    <header class="library-heading">
      <h1>{{ active?.tag.name ?? '我的筆記' }}</h1>
      <RouterLink class="button button-primary" :to="newNote"><Icon name="plus" />新增筆記</RouterLink>
    </header>
    <p v-if="loading || (tagId && !ready && !failed)" class="status-message">載入筆記中…</p>
    <div v-else-if="error" role="alert">{{ error }} <button class="button button-outline" @click="load">重試</button></div>
    <template v-else>
      <div class="search-bar">
        <Icon name="search" />
        <input v-model="search" type="search" aria-label="搜尋筆記" placeholder="搜尋筆記、單字或標籤" />
        <button v-if="search" class="icon-button" aria-label="清除搜尋" @click="search = ''"><Icon name="close" /></button>
      </div>
      <div v-if="!active && !failed && !search.trim()" class="view-switch" role="group" aria-label="瀏覽方式">
        <button :aria-pressed="view === 'tags'" @click="switchView('tags')"><Icon name="tag" />標籤分類</button>
        <button :aria-pressed="view === 'dates'" @click="switchView('dates')"><Icon name="calendar" />日期列表</button>
      </div>
      <p v-if="failed" role="alert">標籤暫時無法載入，仍可依日期查看筆記。</p>
      <div class="result-line">
        <span role="status">{{ showGroups ? tags.length + ' 個標籤 · ' : '' }}{{ visible.length }} 篇筆記</span>
        <button v-if="ready" class="manage" @click="dialog = 'manage'"><Icon name="tag" />管理標籤</button>
      </div>
      <p v-if="showGroups && !ready" class="status-message">載入標籤中…</p>
      <div v-else-if="showGroups && summaries.length" class="notes-list groups">
        <article v-for="{ tag, size, words, starred } in summaries" :key="tag.id" class="note-card group-card" :data-color="tag.color">
          <RouterLink class="group-link" :to="{ name: 'notes', query: { tag: tag.id } }">
            <span class="group-icon"><Icon :name="tag.id === 'none' ? 'cards' : 'tag'" /></span>
            <div>
              <h2>{{ tag.name }}</h2>
              <div class="group-stats">
                <span>{{ size }} 篇筆記</span><span>{{ words }} 個單字</span>
                <span><Icon name="star" />待加強 {{ starred }}</span>
              </div>
            </div>
            <Icon name="chevron" />
          </RouterLink>
          <div v-if="words" class="group-actions">
            <RouterLink class="quick review" :to="{ name:'tag-study', params: { tagId:tag.id, activity:'review' } }"><Icon name="cards" />複習</RouterLink>
            <RouterLink class="quick test" :to="{ name:'tag-study', params: { tagId:tag.id, activity:'quiz' } }"><Icon name="quiz" />測驗</RouterLink>
          </div>
        </article>
      </div>
      <template v-else-if="days.length">
        <section v-for="[day, items] in days" :key="day" class="day-section">
          <h2><time :datetime="day">{{ displayDay(day) }}</time></h2>
          <div class="notes-list">
            <NoteCard v-for="{ note, labels, cards } in items" :key="note.id" :note="note" :tags="labels"
              :cards="cards" :ready="ready" @organize="dialog = note" />
          </div>
        </section>
      </template>
      <div v-else class="library-empty">
        <Icon name="cards" />
        <h2>{{ search.trim() ? '找不到符合的筆記' : active ? '此分類還沒有筆記' : '建立你的第一份筆記' }}</h2>
        <button v-if="search.trim()" class="button button-outline" @click="search = ''">清除搜尋</button>
        <p v-else>點選「新增筆記」，貼上單字就能開始整理。</p>
      </div>
      <p v-if="showGroups && summaries.some(s => s.starred === '—')" class="status-message">部分待加強數量暫時無法讀取。</p>
      <TagDialog v-if="dialog" :tags="tags" :change="change" :counts="counts"
        :selected="dialog === 'manage' ? undefined : dialog.tagIds"
        :apply="dialog === 'manage' ? undefined : apply" @close="dialog = null" />
    </template>
  </section>
</template>
