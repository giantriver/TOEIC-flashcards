<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import { colors, normalize, type Tag } from '@/lib/tags'
import Icon from './Icon.vue'

const props = defineProps<{
  tags: Tag[]
  change: (tag: Tag, action: 'create' | 'edit' | 'remove') => Promise<void>
  counts?: Map<string, number>
  selected?: string[]
  apply?: (ids: string[]) => Promise<void>
}>()
const emit = defineEmits<{ close: [] }>()
const dialog = ref<HTMLDialogElement>()
const nameInput = ref<HTMLInputElement>()
const ids = ref(props.tags.filter(tag => props.selected?.includes(tag.id)).map(tag => tag.id))
const query = ref('')
const draft = ref<Tag | null>(null)
const busy = ref(false)
const error = ref('')
const filtered = computed(() => props.tags.filter(tag => normalize(tag.name).includes(normalize(query.value))))
const heading = computed(() => draft.value
  ? (draft.value.id ? '編輯標籤' : '建立標籤')
  : (props.apply ? '選擇標籤' : '管理標籤'))

onMounted(() => dialog.value?.showModal())

function select(id: string) {
  ids.value = ids.value.includes(id) ? ids.value.filter(item => item !== id) : [...ids.value, id]
}

async function edit(tag?: Tag) {
  error.value = ''
  draft.value = tag ? { ...tag } : { id: '', name: query.value.trim(), color: 'blue' }
  await nextTick()
  nameInput.value?.focus()
}

async function saveTag(remove = false) {
  if (!draft.value || busy.value) return
  const tag = draft.value
  if (remove && !confirm('刪除「' + tag.name + '」？所有筆記都會移除此標籤，筆記內容會保留。')) return
  busy.value = true
  error.value = ''
  try {
    const id = tag.id || crypto.randomUUID()
    await props.change({ ...tag, id }, remove ? 'remove' : tag.id ? 'edit' : 'create')
    if (!tag.id && props.apply) ids.value.push(id)
    draft.value = null
    query.value = ''
  } catch (e) {
    error.value = e instanceof Error && e.name === 'Error' ? e.message : '標籤儲存失敗，請檢查連線後重試。'
  } finally {
    busy.value = false
  }
}

async function done() {
  if (busy.value) return
  busy.value = true
  try {
    await props.apply?.(ids.value)
    dialog.value?.close()
  } catch {
    error.value = '無法更新筆記標籤，請稍後再試。'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <dialog ref="dialog" class="tag-dialog" aria-labelledby="tag-heading" @close="emit('close')"
    @cancel="busy && $event.preventDefault()" @click.self="!busy && dialog?.close()">
    <div class="sheet">
      <header>
        <h2 id="tag-heading">{{ heading }}</h2>
        <button class="icon-button" aria-label="關閉" :disabled="busy" @click="dialog?.close()"><Icon name="close" /></button>
      </header>
      <form v-if="draft" @submit.prevent="saveTag()">
        <label>標籤名稱
          <input ref="nameInput" v-model="draft.name" maxlength="30" required placeholder="例如帕克英文" />
        </label>
        <fieldset>
          <legend>標籤顏色</legend>
          <button v-for="(label, color) in colors" :key="color" type="button" :aria-label="label"
            :aria-pressed="draft.color === color" :data-color="color" @click="draft.color = color">
            <Icon v-if="draft.color === color" name="check" />
          </button>
        </fieldset>
        <div class="sheet-actions">
          <button v-if="draft.id" type="button" class="button button-danger" :disabled="busy" @click="saveTag(true)">刪除</button>
          <button type="button" class="button button-quiet" :disabled="busy" @click="draft = null; error = ''">取消</button>
          <button class="button button-primary" :disabled="busy || !draft.name.trim()">{{ draft.id ? '儲存' : '建立' }}</button>
        </div>
      </form>
      <template v-else>
        <input v-model="query" type="search" maxlength="30" aria-label="搜尋標籤" placeholder="搜尋或建立標籤" />
        <div class="tag-options">
          <button v-for="tag in filtered" :key="tag.id" :disabled="busy"
            :aria-pressed="apply ? ids.includes(tag.id) : undefined" @click="apply ? select(tag.id) : edit(tag)">
            <span class="tag-pill" :data-color="tag.color">{{ tag.name }}</span>
            <template v-if="!apply">{{ counts?.get(tag.id) ?? 0 }} 篇 <Icon name="edit" /></template>
            <Icon v-else-if="ids.includes(tag.id)" name="check" />
          </button>
          <p v-if="!filtered.length">{{ tags.length ? '找不到符合的標籤' : '建立第一個標籤，例如「帕克英文」。' }}</p>
        </div>
        <div class="sheet-actions">
          <button class="button button-quiet" :disabled="busy" @click="edit()"><Icon name="plus" />建立標籤</button>
          <button class="button button-primary" :disabled="busy" @click="done">{{ busy ? '儲存中…' : '完成' }}</button>
        </div>
      </template>
      <p v-if="error" class="form-error" role="alert">{{ error }}</p>
    </div>
  </dialog>
</template>
