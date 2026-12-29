<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import TagDialog from '@/components/TagDialog.vue'
import TagList from '@/components/TagList.vue'
import { localDay } from '@/lib/library'
import { parseFlashcards } from '@/lib/flashcardParser'
import { tagsFor } from '@/lib/tags'
import { useTags } from '@/composables/useTags'
import MarkdownEditor from '@/components/MarkdownEditor.vue'
import { createNote, getNote, updateNote } from '@/composables/useNotes'
import { useAuth } from '@/composables/useAuth'

const route = useRoute()
const router = useRouter()
const { user } = useAuth()
const noteId = computed(() => typeof route.params.id === 'string' ? route.params.id : '')
const isEditing = computed(() => Boolean(noteId.value))
const { tags, ready, failed, change } = useTags()
const tagIds = ref<string[]>([])
const picking = ref(false)
const changed = ref(false)
const query = { tag: route.query.tag }
watch(ready, loaded => {
  if (loaded && !isEditing.value && !changed.value) {
    const initial = tags.value.find(tag => tag.id === route.query.tag)
    if (initial) {
      tagIds.value = [initial.id]
      changed.value = true
    }
  }
}, { immediate: true })
async function selectTags(ids: string[]) {
  tagIds.value = ids
  changed.value = true
}

const title = ref('')
const content = ref('')
const studyDate = ref(localDay())
const cardCount = computed(() => parseFlashcards(content.value).length)
let originalContent = ''
const loading = ref(isEditing.value)
const awaitingTags = computed(() => !isEditing.value && !!query.tag && !ready.value && !failed.value)
const saving = ref(false)
const error = ref('')

onMounted(async () => {
  if (!isEditing.value || !user.value) return
  try {
    const note = await getNote(user.value.uid, noteId.value)
    if (!note) {
      await router.replace({ name: 'notes' })
      return
    }
    tagIds.value = note.tagIds
    title.value = note.title
    studyDate.value = note.studyDate
    originalContent = note.content
    content.value = note.content
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : '讀取筆記失敗。'
  } finally {
    loading.value = false
  }
})

async function save() {
  if (!user.value || saving.value || awaitingTags.value) return
  saving.value = true
  error.value = ''
  try {
    const input = { studyDate: studyDate.value, title: title.value, content: content.value, tagIds: changed.value ? tagIds.value : undefined }
    const id = isEditing.value
      ? (await updateNote(user.value.uid, noteId.value, input, originalContent), noteId.value)
      : await createNote(user.value.uid, input)
    await router.push({ name: 'note-detail', params: { id }, query })
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : '儲存筆記失敗。'
  } finally {
    saving.value = false
  }
}

function cancel() {
  router.push(isEditing.value ? { name: 'note-detail', params: { id: noteId.value }, query } : { name: 'notes', query })
}
</script>

<template>
  <section class="editor-view">
    <p v-if="loading || awaitingTags" class="status-message">載入筆記中...</p>
    <template v-else>
      <p v-if="error" class="form-error">{{ error }}</p>
      <MarkdownEditor :heading="isEditing ? '編輯筆記' : '新增筆記'" v-model:title="title" v-model:content="content" :saving="saving" @save="save" @cancel="cancel">
        <div class="editor-meta">
          <label>學習日期<input v-model="studyDate" required type="date" min="1000-01-01" max="9999-12-31" /></label>
          <div v-if="ready" class="editor-tags">
            <TagList :tags="tagsFor(tagIds, tags)" />
            <button class="button button-outline" type="button" :disabled="saving" @click="picking = true">＋ 選擇標籤</button>
          </div>
        </div>
        <p v-if="failed">標籤暫時無法載入，儲存不會影響原有標籤。</p>
        <div class="card-total" role="status" :class="{ warning: content.trim() && !cardCount }">
          已辨識 {{ cardCount }} 張字卡
          <span v-if="content.trim() && !cardCount">請確認格式，例如 <code>- **allocate** `v.` 分配</code></span>
        </div>
      </MarkdownEditor>
      <TagDialog v-if="picking" :tags="tags" :change="change" :selected="tagIds" :apply="selectTags" @close="picking = false" />
    </template>
  </section>
</template>

