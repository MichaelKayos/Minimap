<script setup lang="ts">
import { useMessages } from '../../composables/use-i18n'
import type { SettingValue } from '../../../../shared/settings'

defineProps<{ markdown: boolean }>()
const mode = defineModel<SettingValue<'markdownMode'>>('mode', { required: true })
const showSource = defineModel<boolean>('showSource', { required: true })
const t = useMessages()
</script>
<template>
  <div class="modes segmented" role="group" :aria-label="t.files.preview.view">
    <template v-if="markdown">
      <button
        v-for="(title, key) in t.files.markdown.modes"
        :key="key"
        type="button"
        :data-mode="key"
        :aria-pressed="mode === key"
        @click="mode = key"
      >
        {{ title }}
      </button>
    </template>
    <template v-else>
      <button type="button" :aria-pressed="!showSource" @click="showSource = false">
        {{ t.files.preview.rendered }}
      </button>
      <button type="button" :aria-pressed="showSource" @click="showSource = true">
        {{ t.files.preview.source }}
      </button>
    </template>
  </div>
</template>
<style scoped>
.modes {
  flex-wrap: wrap;
}

.modes button {
  min-height: 0;
  padding: 3px 6px;
  font-size: var(--text-s);
}
</style>
