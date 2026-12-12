<script setup lang="ts">
/** Eine Zeile in „Features zuordnen“: Kästchen, Name und Ordner des Features. */
import type { Feature } from '../../../../shared/workflow/model'

defineProps<{ feature: Pick<Feature, 'id' | 'title'>; checked: boolean }>()
const emit = defineEmits<{ check: [on: boolean] }>()
</script>

<template>
  <label class="choice line">
    <input type="checkbox" :checked="checked" @change="emit('check', ($event.target as HTMLInputElement).checked)" />
    <span class="choice-title">{{ feature.title }}</span>
    <span class="choice-sub">{{ feature.id }}/</span>
  </label>
</template>
