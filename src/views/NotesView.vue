<script lang="ts">
// Keep the current search when returning from a note. Never put study terms in URLs.
let previous: { uid: string; search: string; filter: string } | undefined
</script>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useAuth } from '@/composables/useAuth'
import { getNotes, updateNoteTags } from '@/composables/useNotes'
import { useTags } from '@/composables/useTags'
import { matchesSearch, tagsFor } from '@/lib/tags'
import NoteCard from '@/components/NoteCard.vue'
import TagDialog from '@/components/TagDialog.vue'
import Icon from '@/components/Icon.vue'
import type { Note } from '@/types/note'

const { user } = useAuth()
const { tags, ready, failed, change } = useTags()
const notes = ref<Note[]>([])
const loading = ref(true)
const error = ref('')
const uid = user.value!.uid
const saved = previous?.uid === uid ? previous : undefined
const search = ref(saved?.search ?? '')
const filter = ref(saved?.filter ?? 'all')
const strip = ref<HTMLElement>()
const dialog = ref<Note | 'manage' | null>(null)
const rows = computed(() => notes.value.map(note => ({ note, labels: tagsFor(note.tagIds, tags.value) })))
const counts = computed(() => {
  const result = new Map<string, number>()
  for (const { labels } of rows.value) {
    if (!labels.length) result.set('none', (result.get('none') ?? 0) + 1)
    for (const tag of labels) result.set(tag.id, (result.get(tag.id) ?? 0) + 1)
  }
  return result
})
const filters = computed(() => [
  { id: 'all', name: '全部', color: '' },
  ...tags.value,
  { id: 'none', name: '未分類', color: '' },
])
const visible = computed(() => rows.value.filter(({ note, labels }) => {
  const match = filter.value === 'all' || (filter.value === 'none'
    ? !labels.length : labels.some(tag => tag.id === filter.value))
  return match && matchesSearch(note, labels, search.value)
}))

watch([ready, failed, filters], () => {
  if (failed.value || (ready.value && !filters.value.some(item => item.id === filter.value))) filter.value = 'all'
})
watch([strip, filter, filters], () => {
  const container = strip.value
  const selected = container?.querySelector<HTMLElement>('[aria-pressed="true"]')
  if (!container || !selected) return
  const item = selected.getBoundingClientRect()
  const bounds = container.getBoundingClientRect()
  if (item.left < bounds.left || item.right > bounds.right) {
    container.scrollLeft += item.left - bounds.left - (bounds.width - item.width) / 2
  }
}, { flush: 'post' })

watch([filter, search], () => { previous = { uid, search: search.value, filter: filter.value } })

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
    <header class="library-heading">
      <h1>我的筆記</h1>
      <RouterLink class="button button-primary" :to="{ name: 'note-new' }"><Icon name="plus" />新增筆記</RouterLink>
    </header>
    <p v-if="loading" class="status-message">載入筆記中…</p>
    <div v-else-if="error" role="alert">{{ error }} <button class="button button-outline" @click="load">重試</button></div>
    <template v-else>
      <div class="search-bar">
        <Icon name="search" />
        <input v-model="search" type="search" aria-label="搜尋筆記" placeholder="搜尋標題、單字或標籤" />
        <button v-if="search" class="icon-button" aria-label="清除搜尋" @click="search = ''"><Icon name="close" /></button>
      </div>
      <div v-if="ready" class="filter-bar">
        <div ref="strip" class="filters" role="group" aria-label="依標籤篩選">
          <button v-for="item in filters" :key="item.id" :aria-pressed="filter === item.id"
            :data-color="item.color" @click="filter = filter === item.id ? 'all' : item.id">
            <b>{{ item.name }}</b> <span>{{ item.id === 'all' ? notes.length : counts.get(item.id) ?? 0 }}</span>
          </button>
        </div>
        <button class="manage" @click="dialog = 'manage'"><Icon name="tag" />管理標籤</button>
      </div>
      <p v-if="failed" role="alert">標籤暫時無法載入，仍可搜尋筆記標題與內容。</p>
      <div v-if="notes.length" class="result-line">
        <span role="status">{{ visible.length }} 篇筆記</span>
        <button v-if="search || filter !== 'all'" @click="search = ''; filter = 'all'">清除篩選</button>
        <span v-else>最近更新</span>
      </div>
      <div v-if="visible.length" class="notes-list">
        <NoteCard v-for="{ note, labels } in visible" :key="note.id" :note="note" :tags="labels"
          :ready="ready" @organize="dialog = note" />
      </div>
      <div v-else class="library-empty">
        <Icon name="cards" />
        <h2>{{ notes.length ? '找不到符合的筆記' : '建立你的第一份筆記' }}</h2>
        <p>{{ notes.length ? '試試其他關鍵字，或清除篩選條件。' : '貼上 Markdown 單字筆記，就能開始複習與測驗。' }}</p>
      </div>
      <TagDialog v-if="dialog" :tags="tags" :change="change" :counts="counts"
        :selected="dialog === 'manage' ? undefined : dialog.tagIds"
        :apply="dialog === 'manage' ? undefined : apply" @close="dialog = null" />
    </template>
  </section>
</template>
