<script setup lang="ts">
/**
 * Der Diff einer Datei aus der Git-Leiste in einem Feld (git/06): Kopfzeile
 * mit Name, Ordner, Herkunft (Commit oder Arbeitsordner) und Zeilen, darunter
 * die Zeilen mit Nummern alt und neu. Hinzugefügt auf grünem Grund mit grünem
 * ＋, entfernt auf rotem mit rotem − (git-integration I20); das Zeichen sagt es
 * auch ohne Farbe. Nur lesend.
 */
import { computed, watch } from 'vue'
import type { PaneId } from '../../../../shared/pane'
import type { GitDiffTarget } from '../../../../shared/git/git-bar'
import { api } from '../../app/api'
import { useDiffRead } from '../../composables/use-diff-read'
import { useMessages } from '../../composables/use-i18n'
import { useOverlayPane } from '../../composables/use-overlay-pane'
import { reportError } from '../../errors/report-error'
import { shortHash } from '../../git-bar/commit-labels'
import { splitPath } from '../../git-bar/file-rows'
import PaneActions from '../frame/PaneActions.vue'
import DiffBody from '../ui/DiffBody.vue'
import '../frame/pane-bar.css'

const props = defineProps<{ pane: PaneId; target: GitDiffTarget }>()

const t = useMessages()
const { handle, active } = useOverlayPane(() => props.pane)
const { load, view, counts, truncated, reason } = useDiffRead(
  () => api.gitBar.diff(props.target),
  (error) => reportError('Diff der Git-Leiste lesen', error)
)

const parts = computed(() => splitPath(props.target.path))
const origin = computed(() => {
  const target = props.target
  if (target.kind === 'commit') return shortHash(target.hash)
  if (target.kind === 'stash') return `${t.value.gitStashes.diffOrigin(target.index)} · ${shortHash(target.hash)}`
  return target.kind === 'staged'
    ? `${t.value.gitBar.diff.working} · ${t.value.gitBar.diff.staged}`
    : t.value.gitBar.diff.working
})
const facts = computed(() =>
  [
    parts.value.folder || undefined,
    props.target.from ? `${props.target.from} →` : undefined,
    origin.value,
    counts.value ? `+${counts.value.added} −${counts.value.removed}` : undefined
  ].filter((item): item is string => item !== undefined)
)
const failure = computed(() => reason.value && t.value.gitBar.reasons[reason.value])

watch(
  () => props.target,
  () => void load(),
  { immediate: true }
)
</script>

<template>
  <div class="pane-shell git-diff">
    <header class="bar" :class="{ 'active-pane': active }" v-bind="handle">
      <div class="identity">
        <h1 class="title truncate">
          <bdi>{{ parts.name }}</bdi>
        </h1>
        <p class="facts inline-facts">
          <span v-for="fact in facts" :key="fact" class="fact mono">{{ fact }}</span>
        </p>
      </div>
      <PaneActions :pane="pane" />
    </header>
    <DiffBody :label="target.path" :view="view" :truncated="truncated" :failure="failure" :words="t.gitBar.diff" />
  </div>
</template>

<style scoped>
.git-diff {
  container-type: inline-size;
}
</style>
