<script setup lang="ts">
/** Die ungültigen Release-Dateien mit ihrem Grund; sie lassen sich nur öffnen. */
import { useMessages } from '../../../composables/use-i18n'
import { useOpenFile } from '../../../composables/use-open-file'
import type { InvalidRelease } from '../../../workflow/releases-view'
import AppIcon from '../../ui/AppIcon.vue'

defineProps<{ files: readonly InvalidRelease[] }>()

const openFile = useOpenFile()
const t = useMessages()
</script>

<template>
  <ul class="invalid-releases">
    <li v-for="file in files" :key="file.fileName">
      <AppIcon name="warning" />
      <code>{{ file.fileName }}</code>
      <span class="reason">{{ t.workflow.releases.problems.file[file.reason] }}</span>
      <button
        type="button"
        class="text-button"
        :aria-label="`${t.workflow.releases.common.openFile}: ${file.fileName}`"
        @click="openFile(file.path)"
      >
        {{ t.workflow.releases.common.openFile }}
      </button>
    </li>
  </ul>
</template>

<style scoped>
.invalid-releases {
  display: flex;
  flex: none;
  flex-direction: column;
  gap: 2px;
  margin: 0;
  padding: 8px 12px;
  font-size: var(--text-m);
  list-style: none;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
}

li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
}

.ui-icon {
  width: 14px;
  height: 14px;
  color: var(--muted);
}

code {
  font: var(--text-s) var(--mono);
  overflow-wrap: anywhere;
}

.reason {
  flex: 1;
}
</style>
