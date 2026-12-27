<script setup lang="ts">
import { computed } from 'vue'
import type { NativeDraft } from '../../../../shared/contract/native'
import { entryInside, pathPlatformFor } from '../../../../shared/path-containment'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { useOpenFile } from '../../composables/use-open-file'
import { referenceName } from '../../sessions/native-references'
import { useEnvironmentStore } from '../../stores/environment'
import AppIcon from '../ui/AppIcon.vue'

type Reference = NativeDraft['references'][number]
const props = defineProps<{
  references: NativeDraft['references']
  cwd?: string | undefined
}>()
const messages = useMessages()
const open = useOpenFile({ fromTerminal: true })
const environment = useEnvironmentStore()
const folder = computed(() => {
  const root = environment.environment?.path
  return root && props.cwd ? entryInside(root, props.cwd, pathPlatformFor(api.host.id)) : undefined
})
function fileTarget(ref: Reference) {
  if (!('entry' in ref) || folder.value === undefined) return
  const path = folder.value ? folder.value + '/' + ref.entry : ref.entry
  if (ref.kind === 'lines') return { path, target: { line: ref.from } }
  if (ref.kind === 'review-line' && ref.side === 'source') return { path, target: { line: ref.line } }
  return { path, target: undefined }
}
const items = computed(() =>
  props.references.map((entry) => ({ label: referenceName(entry, messages.value), file: fileTarget(entry) }))
)
</script>

<template>
  <div class="submitted-label">{{ messages.nativeChat.submitted }}</div>
  <ul :aria-label="messages.nativeChat.submitted">
    <li v-for="(item, index) in items" :key="index">
      <button
        v-if="item.file"
        class="button quiet small"
        type="button"
        :title="messages.nativeChat.previewFile + ' · ' + item.label"
        @click="open(item.file.path, item.file.target)"
      >
        <AppIcon name="file" />
        <span class="truncate" data-find-text>{{ item.label }}</span>
      </button>
      <span v-else class="truncate" data-find-text :title="item.label">{{ item.label }}</span>
    </li>
  </ul>
</template>

<style scoped>
.submitted-label {
  margin-top: 6px;
  text-align: end;
  font-size: var(--text-s);
  color: var(--muted);
}
ul {
  list-style: none;
  padding: 0;
  display: flex;
  gap: 4px 10px;
  flex-wrap: wrap;
  justify-content: flex-end;
  margin: 4px 0 0;
  color: var(--muted);
  font-size: var(--text-s);
}
li,
button {
  max-width: 100%;
  min-width: 0;
  display: flex;
  align-items: center;
}
/* Schmaler als `.button.small`: Der Verweis steht wie ein Link im Text. */
.button {
  gap: 4px;
  padding: 2px 4px;
  color: var(--accent);
}
button :deep(svg) {
  flex: none;
  width: 14px;
  height: 14px;
}
</style>
