<script setup lang="ts">
/**
 * Dateireferenzen eines Tickets. Der ganze Abschnitt nimmt Dateien aus dem
 * Explorer an; „Datei auswählen“ öffnet die Dateisuche der App und bleibt auch
 * im schmalen Fenster ein Knopf, wo der Explorer fehlt. Den Pfad von Hand gibt
 * es hinter „Pfad eingeben …“.
 */
import { computed, nextTick, ref, watch } from 'vue'
import type { Ticket } from '../../../../shared/workflow/model'
import { api } from '../../app/api'
import { droppedPath, isFileDrag } from '../../explorer/file-drag'
import { useMessages } from '../../composables/use-i18n'
import { reportError } from '../../errors/report-error'
import { useViewOpenStore } from '../../stores/view-open'
import { useDragStore } from '../../stores/drag'
import { useWorkflowNoticesStore } from '../../stores/workflow-notices'
import { useWorkflowWritesStore } from '../../stores/workflow-writes'
import AppIcon from '../ui/AppIcon.vue'
import FileSearch from '../search/FileSearch.vue'
import { referenceToAdd } from '../../workflow/ticket-view'

const props = defineProps<{ ticket: Ticket; readOnly: boolean; busy: boolean }>()
/** Ob die Dateisuche offen ist: Esc gehört dann ihr, nicht den Details. */
const choosing = defineModel<boolean>('choosing', { default: false })

const boardNotices = useWorkflowNoticesStore()
const writes = useWorkflowWritesStore()
const mainViewOpen = useViewOpenStore()
const drag = useDragStore()
const t = useMessages()

/* Welche Referenzen es als Datei gibt. */
const existing = ref<Record<string, boolean>>({})
let existingRequest = 0
watch(
  () => props.ticket.references.join('\n'),
  async () => {
    const references = props.ticket.references
    const mine = ++existingRequest
    if (!references.length) return
    const found = await api.workflow.existing(references).catch((error: unknown) => {
      reportError('Referenzen prüfen', error)
      return {}
    })
    // Eine ältere Antwort überschreibt keine neuere.
    if (mine === existingRequest) existing.value = found
  },
  { immediate: true }
)

function addReference(path: string): void {
  const text = t.value.workflow.ticket
  const result = referenceToAdd(path, props.ticket.references)
  // Ein Hinweis zur Eingabe, kein Fehler (workflow-board/26).
  if ('problem' in result) return boardNotices.notifyHint(text[result.problem])
  if ('already' in result) return boardNotices.notify(text.alreadyLinked)
  void writes.update(props.ticket.path, { kind: 'addReference', path: result.add }, text.linked)
}

/** Entfernen schreibt sofort; der Hinweis danach bietet „Rückgängig“ an. */
function removeReference(path: string): void {
  const ticketPath = props.ticket.path
  void writes.update(
    ticketPath,
    { kind: 'removeReference', path },
    {
      text: t.value.workflow.ticketDetails.removedReference(path),
      error: false,
      action: {
        kind: 'undoRemove',
        label: t.value.workflow.undo.action,
        run: () => {
          boardNotices.dismissNotice()
          void writes.update(ticketPath, { kind: 'addReference', path }, t.value.workflow.ticket.linked)
        }
      }
    }
  )
}

/* Ziehen aus dem Explorer, auf den ganzen Abschnitt. */
const dropping = ref(false)
function dragOver(event: DragEvent): void {
  if (!isFileDrag(event.dataTransfer) || props.readOnly) return
  event.preventDefault()
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy'
  dropping.value = true
}
function dragLeave(event: DragEvent): void {
  const into = event.relatedTarget
  if (into instanceof Node && (event.currentTarget as HTMLElement).contains(into)) return
  dropping.value = false
}
function drop(event: DragEvent): void {
  dropping.value = false
  if (!isFileDrag(event.dataTransfer) || props.readOnly) return
  event.preventDefault()
  const path = droppedPath(event.dataTransfer)
  if (path === undefined) return boardNotices.notifyHint(t.value.workflow.ticket.folderNotFile)
  addReference(path)
}

/* Datei auswählen: die Dateisuche der App. */
function chosen(path: string): void {
  choosing.value = false
  addReference(path)
}

/* Pfad eingeben: erst auf Wunsch ein Feld. */
const typing = ref(false)
const manualPath = ref('')
const pathField = ref<HTMLInputElement>()
async function startTyping(): Promise<void> {
  typing.value = true
  await nextTick()
  pathField.value?.focus()
}
function addManual(): void {
  if (!manualPath.value.trim()) return
  addReference(manualPath.value)
  manualPath.value = ''
}
function pathKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Escape' || manualPath.value) return
  // Ein leeres Feld schließt sich mit Esc, die Details bleiben offen.
  event.preventDefault()
  typing.value = false
}
watch(
  () => props.ticket.path,
  () => {
    typing.value = false
    manualPath.value = ''
  }
)

/** Der Abschnitt zeigt, dass er eine gezogene Datei annimmt. */
const armed = computed(() => !props.readOnly && drag.dragging === 'file')
const dropText = computed(() => (dropping.value ? t.value.workflow.ticket.dropNow : t.value.workflow.ticket.dropHere))
const cannotAdd = computed(() => !manualPath.value.trim() || props.busy)
</script>

<template>
  <section
    class="section references-section"
    :class="{ dropping, armed }"
    aria-labelledby="ticket-references"
    @dragenter="dragOver"
    @dragover="dragOver"
    @dragleave="dragLeave"
    @drop="drop"
  >
    <div class="section-head">
      <h3 id="ticket-references">{{ t.workflow.ticket.references }}</h3>
      <small class="count">{{ t.workflow.ticket.referenceCount(ticket.references.length) }}</small>
    </div>
    <ul v-if="ticket.references.length" class="rows references">
      <li v-for="path in ticket.references" :key="path" :class="{ missing: existing[path] === false }">
        <button
          type="button"
          class="text-button reference"
          :title="t.workflow.ticket.openReference(path)"
          @click="mainViewOpen.showFile(path)"
        >
          <AppIcon name="file" /> <span class="mono">{{ path }}</span>
          <small v-if="existing[path] === false" class="missing-tag">{{ t.workflow.ticket.missingFile }}</small>
        </button>
        <button
          v-if="!readOnly"
          type="button"
          class="icon-button row-action"
          :aria-label="t.workflow.ticket.removeReference(path)"
          :title="t.workflow.ticket.removeReference(path)"
          :disabled="busy"
          @click="removeReference(path)"
        >
          <AppIcon name="close" />
        </button>
      </li>
    </ul>
    <div v-if="!readOnly" class="dropzone" :class="{ active: dropping }">
      <p class="drop-text"><AppIcon name="link" /> <span>{{ dropText }}</span></p>
      <div class="drop-actions">
        <button type="button" class="button" @click="choosing = true">
          <AppIcon name="file" /> {{ t.workflow.ticket.chooseFile }}
        </button>
        <button v-if="!typing" type="button" class="button quiet" @click="startTyping">
          {{ t.workflow.ticket.enterPathToggle }}
        </button>
      </div>
      <form v-if="typing" class="manual" @submit.prevent="addManual">
        <label class="visually-hidden" for="ticket-reference-path">{{ t.workflow.ticket.pathLabel }}</label>
        <input
          id="ticket-reference-path"
          ref="pathField"
          v-model="manualPath"
          type="text"
          spellcheck="false"
          maxlength="4096"
          :placeholder="t.workflow.ticket.enterPath"
          @keydown="pathKeydown"
        />
        <button type="submit" class="button" :disabled="cannotAdd">
          <AppIcon name="plus" /> {{ t.workflow.ticket.add }}
        </button>
      </form>
    </div>
    <FileSearch v-if="choosing" @close="choosing = false" @open="chosen" />
  </section>
</template>

<style scoped>
.missing .mono {
  color: var(--muted);
  text-decoration: line-through;
}

/* „fehlt“: ein neutrales Wort, keine Statusfarbe. */
.missing-tag {
  flex: none;
  padding: 0 6px;
  color: var(--text);
  font-size: var(--text-s);
  line-height: 18px;
  background: var(--inset);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-round);
}

/* Ablage für Dateien aus dem Explorer: gestrichelt, beim Ziehen betont. */
.dropzone {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
  box-sizing: border-box;
  padding: 8px 8px 8px 12px;
  color: var(--muted);
  font-size: var(--text-m);
  border: 1px dashed var(--line-strong);
  border-radius: var(--radius-m);
  transition:
    border-color 0.15s ease,
    background-color 0.15s ease,
    color 0.15s ease;
}

.drop-text {
  display: flex;
  flex: 1 1 180px;
  align-items: center;
  gap: 8px;
  min-width: 0;
  margin: 0;
  overflow-wrap: anywhere;
}

.drop-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.armed .dropzone {
  color: var(--text);
  background: var(--accent-bg);
  border-color: var(--line-accent);
}

.dropzone.active {
  color: var(--text);
  background: var(--selected);
  border-style: solid;
  border-color: var(--accent);
}

@media (prefers-reduced-motion: reduce) {
  .dropzone {
    transition: none;
  }
}

.dropzone .manual {
  flex: 1 1 100%;
}

/* Schmal, wo der Explorer fehlt: der Satz zum Ziehen tritt zurück, „Datei auswählen“ füllt die Zeile. */
@container workflow (max-width: 480px) {
  .drop-actions,
  .drop-actions .button:first-child {
    flex: 1 1 auto;
  }
}
</style>
