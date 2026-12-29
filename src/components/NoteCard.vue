<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { noteName } from '@/lib/library'
import type { Flashcard } from '@/types/flashcard'
import type { Note } from '@/types/note'
import type { Tag } from '@/lib/tags'
import Icon from './Icon.vue'
import TagList from './TagList.vue'

const props = defineProps<{ note: Note; cards: Flashcard[]; tags: Tag[]; ready: boolean }>()
defineEmits<{ organize: [] }>()
const route = useRoute()
const query = computed(() => ({ tag: route.query.tag }))
const preview = computed(() => props.cards.slice(0, 5).map(card => card.front).join(' · ')
  || props.note.content.replace(/[#*>`]/g, '').trim() || '尚未輸入內容')
</script>

<template>
  <article class="note-card">
    <RouterLink class="note-card-main" :to="{ name: 'note-detail', params: { id: note.id }, query }">
      <h2 v-if="note.title">{{ note.title }}</h2>
      <p :class="{ lead: !note.title }">{{ preview }}</p>
    </RouterLink>
    <button v-if="ready" class="note-tags" :aria-label="'整理標籤 · ' + noteName(note)" @click="$emit('organize')">
      <TagList :tags="tags" />
      <span class="add-tag"><Icon name="plus" />{{ tags.length ? '' : '加入標籤' }}</span>
    </button>
    <footer>
      <span>{{ cards.length }} 張卡片</span>
      <RouterLink v-if="!cards.length" class="quick review" :to="{ name: 'note-edit', params: { id: note.id }, query }"><Icon name="edit" />編輯筆記</RouterLink>
      <template v-else>
        <RouterLink class="quick review" :to="{ name: 'review', params: { id: note.id }, query }"><Icon name="cards" />複習</RouterLink>
        <RouterLink class="quick test" :to="{ name: 'note-detail', params: { id: note.id }, query: { ...query, mode: 'quiz' } }"><Icon name="quiz" />測驗</RouterLink>
      </template>
    </footer>
  </article>
</template>
