<script setup lang="ts">
const paths = {
  cards: 'M7 4h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM2 9v10a2 2 0 0 0 2 2h12M9 9h8M9 13h4',
  tag: 'M3 4a1 1 0 0 1 1-1h8l9 9-9 9-9-9ZM8 8h.01M9 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
  plus: 'M5 12h14M12 5v14',
  close: 'M6 6l12 12M6 18 18 6',
  check: 'M4 12l5 5L20 6',
  edit: 'M4 16 16 4l4 4L8 20H4ZM13 7l4 4',
  quiz: 'M6 4h12a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM9 2v4m6-4v4M8 13l3 3 5-6',
}
defineProps<{ name: keyof typeof paths }>()
</script>
<template>
  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path :d="paths[name]" />
  </svg>
</template>
