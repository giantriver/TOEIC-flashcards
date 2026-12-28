<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import TagDialog from '@/components/TagDialog.vue'
import TagList from '@/components/TagList.vue'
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
async function selectTags(ids: string[]) {
  tagIds.value = ids
  changed.value = true
}

const title = ref('')
const content = ref('')
let originalContent = ''
const loading = ref(isEditing.value)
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
    originalContent = note.content
    content.value = note.content
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : '讀取筆記失敗。'
  } finally {
    loading.value = false
  }
})

async function save() {
  if (!user.value) return
  saving.value = true
  error.value = ''
  try {
    const input = { title: title.value, content: content.value, tagIds: changed.value ? tagIds.value : undefined }
    const id = isEditing.value
      ? (await updateNote(user.value.uid, noteId.value, input, originalContent), noteId.value)
      : await createNote(user.value.uid, input)
    await router.push({ name: 'note-detail', params: { id } })
  } catch (caught) {
    error.value = caught instanceof Error ? caught.message : '儲存筆記失敗。'
  } finally {
    saving.value = false
  }
}

function cancel() {
  router.push(isEditing.value ? { name: 'note-detail', params: { id: noteId.value } } : { name: 'notes' })
}
</script>

<template>
  <section class="editor-view">
    <div class="page-heading compact-heading">
      <div>
        <p class="eyebrow">{{ isEditing ? '編輯筆記' : '新增筆記' }}</p>
        <h1>{{ isEditing ? '更新內容' : '建立筆記' }}</h1>
      </div>
    </div>
    <p v-if="loading" class="status-message">載入筆記中...</p>
    <template v-else>
      <p v-if="error" class="form-error">{{ error }}</p>
      <MarkdownEditor v-model:title="title" v-model:content="content" :saving="saving" @save="save" @cancel="cancel">
        <div v-if="ready" class="editor-tags">
          <TagList :tags="tagsFor(tagIds, tags)" />
          <button class="button button-outline" type="button" :disabled="saving" @click="picking = true">＋ 選擇標籤</button>
        </div>
        <p v-if="failed">標籤暫時無法載入，儲存不會影響原有標籤。</p>
      </MarkdownEditor>
      <TagDialog v-if="picking" :tags="tags" :change="change" :selected="tagIds" :apply="selectTags" @close="picking = false" />
    </template>
  </section>
</template>

