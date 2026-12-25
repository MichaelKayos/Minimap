<script setup lang="ts">
/**
 * Details eines geöffneten Stashes unter seiner Zeile (git-integration/10, I15):
 * Anwenden, Pop und Löschen und die Dateien des
 * Stashes; ein Klick auf eine Datei öffnet ihren Diff im Feld.
 */
import { computed } from 'vue'
import type { GitDiffTarget } from '../../../../shared/git/git-bar'
import type { Stash } from '../../../../shared/git/stashes'
import { useMessages } from '../../composables/use-i18n'
import { canRemoveStash, stashFileRows } from '../../git-bar/stash-rows'
import type { StashFilesRead } from '../../stores/git-stashes'
import LoadingNotice from '../ui/LoadingNotice.vue'
import GitDetailsFiles from '../git-review/GitDetailsFiles.vue'

const props = defineProps<{
  stash: Stash
  read: StashFilesRead
  shownDiff: GitDiffTarget | undefined
  busy: boolean
}>()
const emit = defineEmits<{
  open: [target: GitDiffTarget]
  apply: []
  pop: []
  drop: []
}>()

const t = useMessages()
const details = computed(() => (props.read.kind === 'read' ? props.read.files : undefined))
const rows = computed(() => (details.value ? stashFileRows(props.stash, details.value.files) : []))
const moreFilesText = computed(() =>
  details.value && details.value.fileCount > rows.value.length
    ? t.value.gitStashes.moreFiles(details.value.fileCount - rows.value.length)
    : undefined
)
</script>

<template>
  <div class="details" role="region" :aria-label="t.gitStashes.row(stash.index)">
    <div class="stash-actions">
      <button type="button" class="button small quiet" :disabled="busy" @click="emit('apply')">
        {{ t.gitStashes.apply }}
      </button>
      <button type="button" class="button small quiet" :disabled="!canRemoveStash(stash, busy)" @click="emit('pop')">
        {{ t.gitStashes.pop }}
      </button>
      <button
        type="button"
        class="button small quiet danger-text"
        :disabled="!canRemoveStash(stash, busy)"
        @click="emit('drop')"
      >
        {{ t.gitStashes.drop }}
      </button>
    </div>
    <p v-if="!stash.proof" class="failed">{{ t.gitStashes.refused }}</p>
    <LoadingNotice v-if="read.kind === 'reading'" :label="t.gitBar.loading" />
    <p v-else-if="read.kind === 'failed'" class="failed">{{ t.gitBar.reasons[read.reason] }}</p>
    <GitDetailsFiles
      v-else-if="details"
      :caption="t.gitStashes.files(details.fileCount)"
      :rows="rows"
      :more-text="moreFilesText"
      :shown-diff="shownDiff"
      @open="emit('open', $event)"
    />
  </div>
</template>

<style scoped>
.details {
  padding: 4px 8px 10px 24px;
  font-size: var(--text-m);
}

.stash-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-bottom: 8px;
}

.stash-actions .button {
  max-width: 100%;
  height: auto;
  white-space: normal;
  overflow-wrap: anywhere;
}

.danger-text {
  color: var(--red);
}

.failed {
  margin: 0;
  padding: 2px 8px;
  color: var(--hidden);
  font-size: var(--text-s);
}
</style>
