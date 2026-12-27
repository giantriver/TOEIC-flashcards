<script setup lang="ts">
import type { Tag } from '@/lib/tags'
defineProps<{ tags: Tag[] }>()
</script>
<template>
  <span v-for="tag in tags" :key="tag.id" class="tag-pill" :data-color="tag.color">{{ tag.name }}</span>
</template>
