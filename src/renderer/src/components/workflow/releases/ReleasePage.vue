<script setup lang="ts">
/**
 * Die Seite eines Releases: Kopf mit Version, Name, Status, Daten und Fortschritt, darunter die Reiter: „Umfang“ mit
 * Risiken und Tickets, „Freigabe“ mit den Kriterien, „Release Notes“ mit ihrem Abschnitt und nach dem
 * Veröffentlichen „Meldungen“. Ein offenes Release lässt sich hier ändern, ein abgesagtes wieder planen (`ReleaseForm`); „Veröffentlichen …“
 * hält ein offenes fest (D9), sobald weder Eingaben noch Züge der Planungsfläche an ihm warten, danach zeigt es die ausgelieferten Tickets. Eine ungültige Datei zeigt nur ihren Grund, ein Ordner, der sich nicht lesen lässt, den seinen.
 */
import { computed, ref, useTemplateRef, watch } from 'vue'
import { isOpenRelease } from '../../../../../shared/releases/model'
import { releaseProgress } from '../../../../../shared/releases/scope'
import { versionOfFile } from '../../../../../shared/releases/version'
import { useMessages } from '../../../composables/use-i18n'
import { useOpenFile } from '../../../composables/use-open-file'
import { useReleaseEditsStore } from '../../../stores/release-edits'
import { useReleasePlanningStore } from '../../../stores/release-planning'
import { useWorkflowDialogsStore } from '../../../stores/workflow-dialogs'
import { useWorkflowNavigationStore } from '../../../stores/workflow-navigation'
import { criteriaView } from '../../../workflow/release-criteria'
import { followUpsView } from '../../../workflow/release-follow-ups'
import {
  emptyWord,
  releaseStates,
  scopeCards,
  type InvalidRelease,
  type ReleaseSource,
  type ReleaseTab,
  type ShownRelease
} from '../../../workflow/releases-view'
import AppIcon from '../../ui/AppIcon.vue'
import LoadingNotice from '../../ui/LoadingNotice.vue'
import PendingChanges from './PendingChanges.vue'
import ReleaseFacts from './ReleaseFacts.vue'
import ReleaseForm from './ReleaseForm.vue'
import ReleasePanel from './ReleasePanel.vue'
import ReleaseProblems from './ReleaseProblems.vue'
import ReleaseProgress from './ReleaseProgress.vue'
import ReleaseTabs from './ReleaseTabs.vue'

const props = defineProps<{
  fileName: string
  /** Die Datei, wie sie gelesen ist; ohne sie wird noch gelesen. */
  entry: ShownRelease | InvalidRelease | undefined
  /** Das Board; fehlt es, wird noch gelesen. */
  source: ReleaseSource | undefined
  /** Warum sich der Ordner nicht lesen lässt; dann gibt es keine Datei. */
  problem: string | undefined
}>()

const navigation = useWorkflowNavigationStore()
const dialogs = useWorkflowDialogsStore()
const edits = useReleaseEditsStore()
const planning = useReleasePlanningStore()
const openFile = useOpenFile()
const t = useMessages()
const words = computed(() => t.value.workflow.releases)

const shown = computed(() => (props.entry && 'release' in props.entry ? props.entry : undefined))
const invalid = computed(() => (props.entry && 'reason' in props.entry ? props.entry : undefined))
const release = computed(() => shown.value?.release)
const scope = computed(() => {
  if (!release.value || !props.source) return undefined
  const cards = scopeCards(release.value, props.source)
  return {
    cards,
    progress: releaseProgress(release.value, props.source),
    states: releaseStates(release.value, props.source),
    empty: emptyWord(release.value)
  }
})
const criteria = computed(() =>
  release.value && props.source
    ? criteriaView(edits.criteriaOf(props.fileName, release.value), props.source)
    : undefined
)

const followUps = computed(() =>
  release.value && props.source ? followUpsView(release.value, props.source) : undefined
)

const chosenTab = ref<ReleaseTab>('scope')
const tabs = computed((): { key: ReleaseTab; label: string; open?: number }[] => [
  { key: 'scope', label: words.value.fields.scope },
  { key: 'criteria', label: words.value.criteria.tab, open: criteria.value?.open ?? 0 },
  { key: 'notes', label: words.value.notes.tab },
  ...(release.value?.status === 'released'
    ? [{ key: 'followUps' as const, label: words.value.fields.follow_ups, open: followUps.value?.open ?? 0 }]
    : [])
])
/** Der gewählte Reiter, solange es ihn gibt: Nur ein veröffentlichtes Release hat „Meldungen“. */
const tab = computed(() => (tabs.value.some(({ key }) => key === chosenTab.value) ? chosenTab.value : 'scope'))
const version = computed(() =>
  invalid.value ? props.fileName : (release.value?.version ?? versionOfFile(props.fileName))
)

const publishable = computed(() => !!release.value && isOpenRelease(release.value))
/** Ungespeicherte Eingaben und Züge gingen verloren: Danach ist das Release fest. */
const unsaved = computed(() => edits.isEdited(props.fileName) || planning.touches(props.fileName))
const publish = (): void => void dialogs.show({ kind: 'publish-release', fileName: props.fileName })

// Nach dem Veröffentlichen gibt es den Knopf nicht mehr, von dem der Dialog kam: Der Fokus geht auf die Überschrift,
// ob der neue Stand vor oder nach dem Schließen des Dialogs kommt.
const heading = useTemplateRef('heading')
let closed = false
watch(
  [publishable, () => dialogs.current],
  ([open, dialog], [wasOpen]) => {
    closed = !open && (closed || wasOpen)
    if (!closed || dialog) return
    closed = false
    if (document.activeElement === document.body) heading.value?.focus({ preventScroll: true })
  },
  { flush: 'post' }
)
</script>

<template>
  <section class="page has-back release-page" aria-labelledby="features-title">
    <header>
      <button type="button" class="button quiet back-link" @click="navigation.showReleases()">
        <AppIcon name="back" />{{ words.view.releases }}
      </button>
      <div class="title-row">
        <h1 id="features-title" ref="heading" tabindex="-1" class="page-title">{{ version }} {{ release?.name }}</h1>
        <button v-if="publishable" type="button" class="button primary" :disabled="!source || unsaved" @click="publish">
          {{ words.publish.open }}
        </button>
      </div>
      <template v-if="shown">
        <ReleaseForm v-if="shown.release.status !== 'released'" :entry="shown" />
        <ReleaseFacts :release="shown.release" />
      </template>
      <ReleaseProgress
        v-if="scope"
        class="progress"
        :progress="scope.progress"
        :states="scope.states"
        :empty="scope.empty"
      />
      <ReleaseProblems v-if="shown" :problems="shown.problems" />
      <ReleaseTabs v-if="scope" :model-value="tab" :tabs="tabs" @update:model-value="(key) => (chosenTab = key)" />
    </header>
    <div class="body">
      <p v-if="problem" class="notice" role="status"><AppIcon name="warning" /> {{ problem }}</p>
      <div v-else-if="invalid" class="invalid">
        <p><AppIcon name="warning" />{{ words.problems.file[invalid.reason] }}</p>
        <button type="button" class="button" @click="openFile(invalid.path)">{{ words.common.openFile }}</button>
      </div>
      <ReleasePanel
        v-else-if="shown && source && scope && criteria && followUps"
        :tab="tab"
        :entry="shown"
        :source="source"
        :cards="scope.cards"
        :criteria="criteria"
        :follow-ups="followUps"
      />
      <LoadingNotice v-else :label="words.common.loading" />
    </div>
    <PendingChanges :file-name="fileName" />
  </section>
</template>

<style scoped>
/* Der Fuß steht außerhalb von `.body` und bekommt dessen Rand. */
.pending-changes.shown {
  margin: 0 var(--page-inline) 18px;
}

.progress {
  width: min(100%, 520px);
}

.invalid p {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0 0 10px;
}

.notice .ui-icon,
.invalid .ui-icon {
  width: 14px;
  height: 14px;
  color: var(--muted);
}
</style>
