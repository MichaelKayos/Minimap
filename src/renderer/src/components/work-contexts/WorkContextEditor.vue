<script setup lang="ts">
/**
 * Der Editor eines Arbeitsstands im Hauptbereich (M15, Ticket 53; Clickdummy `editor`). Er zeigt
 * den bestätigten Inhalt mit dem Entwurf dieses Fensters darüber (`work-contexts/editor.ts`) und
 * hält selbst keinen Text: Jede Eingabe geht in den Entwurf (`work-context-drafts.ts`), der nach
 * kurzer Pause gesichert wird. So bleibt die Bearbeitung beim Wechsel zwischen Ständen erhalten,
 * und ein anderes Fenster desselben Projekts findet den Entwurf unter „Weitere Entwürfe“.
 * Bestätigen führt je Eintrag zusammen; offene Konflikte stehen darüber (`WorkContextConflicts.vue`, Ticket 55),
 * darunter die offenen Vorschläge der Agenten (`WorkContextSuggestions.vue`, Ticket 61).
 * Zustand und Verknüpfungen (Ticket 57): Abgeschlossen und archiviert sind Name, Inhalt und Struktur
 * gesperrt, bis der Nutzer den Stand wieder aufnimmt; Rechte und Verknüpfungen bleiben änderbar.
 * Name, Verknüpfungen und Arbeitskopien klappen aus dem Kopf auf (`WorkContextDetails.vue`); über den
 * Reitern stehen sonst nur offene Fragen (Konflikte, Vorschläge, Vorgemerktes, Abschluss).
 */
import { computed, ref, useId, watch } from 'vue'
import { useDomEvent } from '../../composables/use-dom-event'
import { useMessages } from '../../composables/use-i18n'
import { useWorkContextDraftsStore } from '../../stores/work-context-drafts'
import { useWorkContextsStore } from '../../stores/work-contexts'
import { editorView, type WorkContextView } from '../../work-contexts/editor'
import { usePluginStates } from '../../composables/use-plugin-states'
import WorkContextPullRequests from './WorkContextPullRequests.vue'
import WorkContextConflicts from './WorkContextConflicts.vue'
import WorkContextSuggestions from './WorkContextSuggestions.vue'
import WorkContextEventPrompts from './WorkContextEventPrompts.vue'
import WorkContextEditorHeader from './WorkContextEditorHeader.vue'
import WorkContextViewSwitch from './WorkContextViewSwitch.vue'
import WorkContextViewPanel from './WorkContextViewPanel.vue'
import WorkContextDetails from './WorkContextDetails.vue'
import { useWorkContextStructureStore } from '../../stores/work-context-structure'
import { arrangeSections, sectionName } from '../../work-contexts/sections'
import { useWorkContextReviews } from '../../composables/use-work-context-reviews'
import { useReviewReturnStore } from '../../stores/work-context-review-return'

const props = defineProps<{ id: string }>()

const t = useMessages()
const { running } = usePluginStates()
const contexts = useWorkContextsStore()
const drafts = useWorkContextDraftsStore()
const structure = useWorkContextStructureStore()
// Zurück von der Prüfseite: wieder im Reiter Reviews (Ticket 76).
const view = ref<WorkContextView>(useReviewReturnStore().restore?.contextId === props.id ? 'reviews' : 'content')
const reviews = useWorkContextReviews(() => props.id)
/** „Name und Verknüpfungen“ aufgeklappt; je Stand zu. */
const details = ref(false)
const detailsId = useId()

/** Der Stand, sobald er für diese ID gelesen ist. */
const context = computed(() => (contexts.current?.id === props.id ? contexts.current : undefined))
const draft = computed(() => drafts.drafts[props.id])
const shown = computed(() => context.value && editorView(context.value, draft.value))
const text = computed(() => t.value.workContexts.editor)
const words = computed(() => t.value.workContextStructure)
/** Die sichtbaren Abschnitte in der Folge der Struktur, mit Einträgen aus Stand und Entwurf. */
const sections = computed(
  () =>
    shown.value &&
    arrangeSections(shown.value.sections, structure.layouts[props.id] ?? [], (item) =>
      sectionName(item, words.value.kinds)
    )
)
const keys = computed(() => shown.value?.sections.map(({ key }) => key) ?? [])
/** Abgeschlossen oder archiviert: erst nach Wiederaufnahme oder Wiederherstellung änderbar. */
const locked = computed(() => context.value?.state === 'completed' || context.value?.state === 'archived')
/** Bestätigen und Verwerfen: nur mit Entwurf und nicht gesperrt. */
const editable = computed(() => !!draft.value && !locked.value)
const problem = computed(() => contexts.problem && t.value.workContexts.problems[contexts.problem.reason])

/** Der Zustand des Inhalts als Wort: bestätigt, Entwurf gesichert oder nicht gesichert. */
const status = computed(() => {
  if (drafts.unsaved.includes(props.id)) return text.value.unsaved
  if (draft.value) return text.value.saved
  return context.value ? text.value.confirmed(context.value.revision) : text.value.loading
})

async function load(id: string): Promise<void> {
  void structure.load(id)
  await contexts.open(id)
  if (id !== props.id) return
  await drafts.restore(id)
  await drafts.loadStored(id)
}
watch(() => props.id, load, { immediate: true })
watch(
  () => props.id,
  () => (details.value = false)
)
// Zurück im Fenster: Entwürfe anderer Fenster neu lesen.
useDomEvent('window', 'focus', () => void drafts.loadStored(props.id))

async function discard(): Promise<void> {
  await drafts.discard(props.id)
  await drafts.loadStored(props.id)
}
</script>

<template>
  <section class="page has-back work-context-editor">
    <WorkContextEditorHeader
      :title="shown?.title ?? ''"
      :context="context"
      :editable="editable"
      :status="status"
      :problem="problem"
      :details="details"
      :details-id="detailsId"
      @confirm="drafts.commit(id)"
      @discard="discard"
      @details="details = !details"
    />
    <div v-if="shown && context" class="body">
      <WorkContextPullRequests
        v-if="running.has('pull-requests') && view === 'content' && !details"
        :id="id"
        :locked="locked || context.state === 'paused'"
      />
      <WorkContextDetails v-if="details" :id="detailsId" :context="context" :title="shown.title" :locked="locked" />
      <fieldset class="plain" :disabled="locked">
        <WorkContextConflicts :context="context" />
      </fieldset>
      <WorkContextSuggestions :context="context" />
      <WorkContextEventPrompts :context="context" />
      <WorkContextViewSwitch v-model="view" :open-reviews="reviews.open.length" />
      <WorkContextViewPanel
        v-model:view="view"
        :context="context"
        :locked="locked"
        :keys="keys"
        :sections="sections || shown.sections"
      />
    </div>
    <div v-else class="body">
      <p class="notice" role="status">{{ problem ?? text.loading }}</p>
    </div>
  </section>
</template>

<style scoped>
.work-context-editor {
  height: 100%;
}

.plain {
  display: grid;
  gap: 14px;
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.body {
  display: grid;
  /* Eine Spalte, die schrumpfen darf: Sonst setzt das breiteste Kind die Breite, und neben dem rechten Bereich rollt der Editor waagerecht. */
  grid-template-columns: minmax(0, 1fr);
  align-content: start;
  gap: 14px;
  max-width: 820px;
}
</style>
