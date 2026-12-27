<script setup lang="ts">
/**
 * Die Details eines Commits unter seiner Zeile im Verlauf (git/06): Betreff,
 * Nachricht (sechs Zeilen, dann „Ganze Nachricht“), Autor, Zeit, Hash (Klick
 * kopiert), bei einem Merge seine Eltern, und die Dateien gegen den ersten
 * Elter; eine Datei öffnet ihren Diff im Feld.
 */
import { computed, ref } from 'vue'
import type { GitDiffTarget } from '../../../../shared/git/git-bar'
import { useMessages } from '../../composables/use-i18n'
import { shortHash } from '../../git-bar/commit-labels'
import { commitFileRows } from '../../git-bar/file-rows'
import { useGitHistoryStore, type CommitRead } from '../../stores/git-history'
import { formatTime } from '../../util/format'
import LoadingNotice from '../ui/LoadingNotice.vue'
import GitDetailsFiles from './GitDetailsFiles.vue'

const props = defineProps<{ hash: string; read: CommitRead; shownDiff: GitDiffTarget | undefined }>()
const emit = defineEmits<{ open: [target: GitDiffTarget] }>()

const t = useMessages()
const history = useGitHistoryStore()
const fullBody = ref(false)
const copied = ref(false)
const details = computed(() => (props.read.kind === 'read' ? props.read.details : undefined))
const rows = computed(() => (details.value ? commitFileRows(details.value) : []))
const longBody = computed(() => (details.value?.body.split('\n').length ?? 0) > 6)
const showMoreBody = computed(() => !!details.value?.body && longBody.value && !fullBody.value)
const hashTitle = computed(() => (copied.value ? t.value.gitBar.details.copied : t.value.gitBar.details.copyHash))
const mergeLabel = computed(() =>
  details.value && details.value.parents.length > 1
    ? t.value.gitBar.details.mergeOf(details.value.parents.map(shortHash).join(' + '))
    : undefined
)
const moreFilesText = computed(() =>
  details.value && details.value.fileCount > rows.value.length
    ? t.value.gitBar.details.moreFiles(details.value.fileCount - rows.value.length)
    : undefined
)

async function copy(): Promise<void> {
  copied.value = await history.copyHash(props.hash)
}
</script>

<template>
  <div class="details" role="region" :aria-label="t.gitBar.details.label(shortHash(hash))">
    <LoadingNotice v-if="read.kind === 'reading'" :label="t.gitBar.loading" />
    <p v-else-if="read.kind === 'failed'" class="failed">{{ t.gitBar.reasons[read.reason] }}</p>
    <template v-else-if="details">
      <p class="subject">{{ details.subject }}</p>
      <p v-if="details.body" class="body" :class="{ all: fullBody }">{{ details.body }}</p>
      <button v-if="showMoreBody" type="button" class="more-body" @click="fullBody = true">
        {{ t.gitBar.details.fullMessage }}
      </button>
      <p class="meta">
        <span>{{ details.author }}</span>
        <time :datetime="new Date(details.time).toISOString()">{{ formatTime(details.time) }}</time>
        <button
          type="button"
          class="hash"
          :class="{ copied }"
          :title="hashTitle"
          :aria-label="`${t.gitBar.details.copyHash}: ${details.hash}`"
          @click="copy"
        >
          {{ shortHash(details.hash) }}
        </button>
        <span v-if="mergeLabel">{{ mergeLabel }}</span>
      </p>
      <GitDetailsFiles
        :caption="t.gitBar.details.files(details.fileCount)"
        :rows="rows"
        :more-text="moreFilesText"
        :shown-diff="shownDiff"
        @open="emit('open', $event)"
      />
    </template>
  </div>
</template>

<style scoped>
.details {
  padding: 6px 8px 12px var(--graph-width);
  font-size: var(--text-m);
}

.subject {
  margin: 0 0 4px;
  font-weight: 600;
  line-height: 1.4;
  overflow-wrap: anywhere;
}

.body {
  display: -webkit-box;
  margin: 0 0 6px;
  overflow: hidden;
  color: var(--muted);
  font-size: var(--text-s);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 6;
}

.body.all {
  display: block;
}

.more-body {
  margin: 0 0 6px;
  padding: 0;
  color: var(--accent);
  background: none;
  border: 0;
  font-size: var(--text-s);
  cursor: pointer;
}

.meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 6px;
  margin: 0 0 8px;
  color: var(--muted);
  font-size: var(--text-s);
}

.meta > * + *::before {
  margin-inline-end: 6px;
  color: var(--hidden);
  content: '·';
}

.hash {
  padding: 0 4px;
  color: var(--muted);
  background: none;
  border: 0;
  border-radius: var(--radius-s);
  font: var(--text-s) var(--mono);
  cursor: pointer;
}

.hash:hover,
.hash.copied {
  color: var(--text);
  background: var(--hover);
}

.failed {
  margin: 0;
  padding: 2px 8px;
  color: var(--hidden);
  font-size: var(--text-s);
}
</style>
