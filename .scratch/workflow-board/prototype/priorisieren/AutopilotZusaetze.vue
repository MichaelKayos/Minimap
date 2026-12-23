<script setup lang="ts">
/**
 * Entwurf (workflow-board/62, Q105): das Wort „Autopilot“ im Kopf des Boards (hinter den Zählern, nicht am Namen: der bricht bei 1030 px schon um) und der Schalter „Autopilot“ in
 * „Feature bearbeiten“. Der Rahmen hängt beides per Teleport in die echten Komponenten (`BoardSummary.vue`,
 * `EditFeatureDialog.vue`); beim Bau gehört es direkt hinein. Der Schalter gilt erst mit „Speichern“, wie die übrigen
 * Felder des Dialogs; dann schreibt er `autopilot: true` in die `spec.md` (Protokoll `workflow.write-spec`). Ist er
 * die einzige Änderung, gibt der Entwurf „Speichern“ frei und schließt den Dialog selbst; beim Bau zählt er zu `dirty`.
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { currentLanguage } from '@src/renderer/src/composables/use-i18n'
import { useWorkflowDialogsStore } from '@src/renderer/src/stores/workflow-dialogs'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { autopilot, setAutopilot } from './prioritaet'
import { textsFor } from './texte'

const board = useWorkflowStateStore()
const workflowDialogs = useWorkflowDialogsStore()
const words = textsFor(currentLanguage())

const heading = shallowRef<HTMLElement | null>(null)
const slot = shallowRef<HTMLElement | null>(null)
let form: HTMLFormElement | null = null

/** Sucht die Ziele: hinter den Zählern im Kopf des Boards und im Dialog den Platz vor dem Feld „Ordner“. */
function find(): void {
  const summary = document.querySelector<HTMLElement>('.summary-row > ul.summary')
  if (summary && !summary.nextElementSibling?.matches('[data-autopilot-badge]')) {
    const place = document.createElement('span')
    place.dataset['autopilotBadge'] = ''
    summary.after(place)
  }
  heading.value = summary ? summary.nextElementSibling as HTMLElement : null
  const dialog = document.querySelector<HTMLFormElement>('.workflow-dialog form')
  const folder = dialog?.querySelector<HTMLElement>('.field:has(.path)')
  if (!dialog || !folder) {
    slot.value = null
    form = null
    return
  }
  if (dialog !== form) {
    form = dialog
    const place = document.createElement('div')
    place.dataset['autopilotSlot'] = ''
    folder.before(place)
    slot.value = place
    form.addEventListener('submit', save, { capture: true })
  }
}
const observer = new MutationObserver(find)
observer.observe(document.body, { childList: true, subtree: true })
onBeforeUnmount(() => observer.disconnect())

const feature = computed(() => board.feature)
const flagged = computed(() => !!feature.value && autopilot.has(feature.value.id))
const editing = computed(() => !!slot.value && !!feature.value && !feature.value.sunset)

/** Der Wert im Dialog; beim Öffnen der gespeicherte. */
const chosen = ref(false)
watch(slot, () => (chosen.value = flagged.value))

/** Nur der Schalter geändert: Der echte Dialog hielte „Speichern“ gesperrt. */
const submitButton = (): HTMLButtonElement | null | undefined => form?.querySelector<HTMLButtonElement>('button[type="submit"]')
let unlocked = false
watch(chosen, (value) => {
  const button = submitButton()
  if (!button) return
  if (value !== flagged.value && button.disabled) {
    button.disabled = false
    unlocked = true
  } else if (value === flagged.value && unlocked) {
    button.disabled = true
    unlocked = false
  }
})

function save(): void {
  const id = feature.value?.id
  if (!id || chosen.value === autopilot.has(id)) return
  setAutopilot([id], chosen.value)
  if (unlocked) {
    unlocked = false
    workflowDialogs.close()
  }
}
</script>

<template>
  <Teleport v-if="heading && flagged" :to="heading">
    <span class="badge" data-autopilot>{{ words.autopilot }}</span>
  </Teleport>
  <Teleport v-if="slot && editing" :to="slot">
    <label class="toggle">
      <input v-model="chosen" type="checkbox" />
      {{ words.autopilot }}
    </label>
  </Teleport>
</template>

<style scoped>
.badge {
  padding: 0 8px;
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 1.5;
  white-space: nowrap;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-round);
}
</style>
