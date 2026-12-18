<script setup lang="ts">
import AppIcon from '../ui/AppIcon.vue'
import { useMessages } from '../../composables/use-i18n'
import type { ManualGroup } from '../../manual/catalog'
defineProps<{ group: ManualGroup; collapsed: boolean; current: string | undefined }>()
const emit = defineEmits<{ select: [id: string]; toggle: [] }>()
const t = useMessages()
</script>
<template>
  <button type="button" class="category" :aria-expanded="!collapsed" @click="emit('toggle')">
    <AppIcon :name="collapsed ? 'right' : 'down'" />{{ t.manual.groups[group.type] }}
  </button>
  <template v-if="!collapsed">
    <button
      v-for="page in group.items"
      :key="page.id"
      type="button"
      class="entry"
      :aria-current="page.id === current ? 'page' : undefined"
      @click="emit('select', page.id)"
    >
      <span :lang="page.language">{{ page.title }}</span><small v-if="page.fallback">{{ t.manual.english }}</small>
    </button>
  </template>
</template>
<style scoped>
.catalog .category {
  margin-top: 9px;
  color: var(--text);
  font-weight: 600;
  padding-left: 2px;
}
.catalog .entry {
  padding-left: 25px;
}
</style>
