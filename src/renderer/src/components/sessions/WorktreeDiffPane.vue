<script setup lang="ts">
/**
 * Der Diff einer Datei aus der Ansicht eines Worktrees als Element-Detail
 * (worktree-management/30, Q49): Rückweg zur Ansicht, Pfad, Art als Wort, Zeilen
 * dazu und weg und womit verglichen wird; „Datei öffnen“ leise daneben. Darunter
 * die Zeilen wie in der Git-Leiste (DiffBody.vue). Nur lesend; neu gelesen wird
 * bei jeder Meldung des Beobachters, eine offene Änderung auch nach einem Blick
 * ohne Meldung, solange das Feld zu sehen ist. Ein Commit ändert sich nicht: Sein Diff (34) wird nur einmal gelesen.
 */
import { computed, onScopeDispose, useTemplateRef, watch } from 'vue'
import { worktreeName } from '../../../../shared/git/worktrees'
import type { WorktreeDiffTarget } from '../../../../shared/git/worktree-diff'
import type { PaneId } from '../../../../shared/pane'
import { pathPlatformFor } from '../../../../shared/path-containment'
import { api } from '../../app/api'
import { useDiffRead } from '../../composables/use-diff-read'
import { useMessages } from '../../composables/use-i18n'
import { useOverlayPane } from '../../composables/use-overlay-pane'
import { useUnchangedLooks, useWorktreeReports } from '../../composables/use-worktree-details'
import { reportError } from '../../errors/report-error'
import { activePaneOf } from '../../frame/view-reducer'
import { comparisonLabel, fileTarget, placeOf } from '../../sessions/worktree-details'
import { useEnvironmentStore } from '../../stores/environment'
import { useViewStore } from '../../stores/view'
import { useViewOpenStore } from '../../stores/view-open'
import { useWorktreeFilesStore } from '../../stores/worktree-files'
import PaneActions from '../frame/PaneActions.vue'
import DiffBody from '../ui/DiffBody.vue'
import WorktreeFilePath from './WorktreeFilePath.vue'
import '../frame/pane-bar.css'

const props = defineProps<{ pane: PaneId; target: WorktreeDiffTarget }>()

const t = useMessages()
const words = computed(() => t.value.environment.worktree.details)
const mainView = useViewStore()
const mainViewOpen = useViewOpenStore()
const files = useWorktreeFilesStore()
const environment = useEnvironmentStore()
const root = useTemplateRef('root')
const { handle, active } = useOverlayPane(() => props.pane)

const { load, answer, view, counts, truncated, reason } = useDiffRead(
  () => api.git.worktreeDiff(props.target),
  (error) => reportError('Diff aus der Ansicht eines Worktrees lesen', error)
)
/** Als Feld der Anordnung bleibt es hinter dem Raster stehen; dort liest es nicht. */
const visible = computed(() => mainView.panes.some(({ id }) => id === props.pane))
const inCommit = props.target.comparison.kind === 'commit'
const looks = props.target.comparison.kind === 'uncommitted' ? [useUnchangedLooks(props.target.worktree)] : []
watch(
  [visible, ...(inCommit ? [] : useWorktreeReports()), ...looks],
  ([now]) => {
    if (now && !(inCommit && answer.value)) void load()
  },
  { immediate: true }
)

const worktree = computed(() =>
  props.target.worktree === null ? t.value.sidebar.worktreeList.mainFolder : worktreeName(props.target.worktree)
)
/** Aus der Liste, sonst gezählt; gekürzt oder binär wäre die Zahl falsch. */
const lines = computed(() => {
  if (!counts.value || view.value?.binary) return undefined
  const listed = answer.value?.lines
  if (listed && listed.added !== null && listed.deleted !== null)
    return { added: listed.added, deleted: listed.deleted }
  if (truncated.value) return undefined
  return { added: counts.value.added, deleted: counts.value.removed }
})
const comparison = computed(() => comparisonLabel(props.target, answer.value?.range ?? null))
const failure = computed(() => reason.value && words.value.diffFailed[reason.value])
/** Wohin „Datei öffnen“ führt; eine gelöschte hat kein Ziel. */
const file = computed(() => {
  const folder = environment.environment?.path
  const change = answer.value?.change
  if (folder === undefined || change === undefined) return undefined
  return fileTarget(placeOf(folder, props.target.worktree, pathPlatformFor(api.host.id)), {
    path: props.target.path,
    change
  })
})

function back(): void {
  void mainView.navigate({ type: 'worktree', path: props.target.worktree })
}

// Zurück zur Ansicht, gleich auf welchem Weg (◀, ✕, Esc): Die Datei in der Liste bekommt den Fokus.
// In der Anordnung bleibt das Feld dahinter stehen und gäbe ihn sonst nicht her.
onScopeDispose(
  mainView.onNavigated(({ before, after }) => {
    if (after.kind !== 'worktree' || after.path !== props.target.worktree) return
    if (activePaneOf(before)?.id !== props.pane) return
    files.returnTo = props.target
    const focused = document.activeElement
    if (focused instanceof HTMLElement && root.value?.contains(focused)) focused.blur()
  })
)
function inspectFiles() {
  const { worktree, path, comparison } = props.target
  if (worktree && comparison.kind !== 'commit')
    void mainViewOpen.open({
      kind: 'worktreeFile',
      path,
      worktree,
      review: comparison.kind === 'branch' ? 'committed' : 'open'
    })
}
</script>

<template>
  <div ref="root" class="pane-shell worktree-diff">
    <header class="bar" :class="{ 'active-pane': active }" v-bind="handle">
      <nav class="trail" :aria-label="t.sidebar.worktreeList.trail">
        <button type="button" class="button back" @click="back">
          <span aria-hidden="true">◀</span> <bdi class="truncate">{{ worktree }}</bdi>
        </button>
      </nav>
      <div class="identity">
        <h1 class="title truncate" :class="{ gone: answer?.change === 'deleted' }">
          <WorktreeFilePath :path="target.path" :from="answer?.from" />
        </h1>
        <p class="facts inline-facts">
          <span v-if="answer" class="fact">{{ words.changes[answer.change] }}</span>
          <span v-if="lines" class="fact mono" role="img" :aria-label="words.lines(lines.added, lines.deleted)"
            >+{{ lines.added }} −{{ lines.deleted }}</span
          >
          <bdi v-if="comparison" class="fact">{{ comparison }}</bdi>
        </p>
      </div>
      <div class="diff-actions">
        <button
          v-if="target.worktree && target.comparison.kind !== 'commit'"
          type="button"
          class="button quiet inspect-files"
          @click="inspectFiles"
        >
          {{ t.gitBar.review.inspect }}
        </button>
        <button v-if="file" type="button" class="button quiet open-file" @click="files.openFile(file, target)">
          {{ words.openFile }}
        </button>
        <PaneActions :pane="pane" />
      </div>
    </header>
    <DiffBody :label="target.path" :view="view" :truncated="truncated" :failure="failure" :words="words.diffWords" />
  </div>
</template>

<style scoped>
.worktree-diff {
  container-type: inline-size;
}

.trail {
  display: flex;
  flex: 0 1 auto;
  min-width: 48px;
  max-width: 30%;
}

.back {
  display: inline-flex;
  flex: 0 1 auto;
  gap: 6px;
  min-width: 0;
}

.identity {
  flex: 1;
}

/* Das Wort der Änderung ist ein Status: Es kürzt nie, die übrigen Angaben schon. */
.fact:first-child {
  flex: none;
}

.gone {
  text-decoration: line-through;
}

.title :deep(.rename-arrow) {
  color: var(--muted);
}

.diff-actions {
  display: flex;
  flex: none;
  align-items: center;
  gap: 4px;
}
</style>
