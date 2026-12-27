<script setup lang="ts">
import { computed } from 'vue'
import { parseFlashcards } from '@/lib/flashcardParser'
import type { Note } from '@/types/note'
import type { Tag } from '@/lib/tags'
import Icon from './Icon.vue'
import TagList from './TagList.vue'

const props = defineProps<{ note: Note; tags: Tag[]; ready: boolean }>()
defineEmits<{ organize: [] }>()
const cards = computed(() => parseFlashcards(props.note.content))
const preview = computed(() => cards.value.slice(0, 5).map(card => card.front).join(' · ')
  || props.note.content.replace(/[#*>`]/g, '').trim() || '尚未輸入內容')
const updatedAt = computed(() => props.note.updatedAt?.toDate().toLocaleDateString('zh-TW') ?? '剛建立')
</script>

<template>
  <article class="note-card">
    <RouterLink class="note-card-main" :to="{ name: 'note-detail', params: { id: note.id } }">
      <h2>{{ note.title }}</h2>
      <p>{{ preview }}</p>
    </RouterLink>
    <button v-if="ready" class="note-tags" :aria-label="'整理標籤 · ' + note.title" @click="$emit('organize')">
      <TagList :tags="tags" />
      <span class="add-tag"><Icon name="plus" />{{ tags.length ? '' : '加入標籤' }}</span>
    </button>
    <footer>
      <span>{{ cards.length }} 張卡片 <time> · {{ updatedAt }}</time></span>
      <RouterLink class="quick review" :to="{ name: 'review', params: { id: note.id } }"><Icon name="cards" />複習</RouterLink>
      <RouterLink class="quick test" :to="{ name: 'note-detail', params: { id: note.id }, query: { mode: 'quiz' } }"><Icon name="quiz" />測驗</RouterLink>
    </footer>
  </article>
</template>
