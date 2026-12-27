<script setup lang="ts">
/**
 * Der Schalter „Worktree“ an einem Einstieg (worktree-management/05, Spec Q5):
 * an der Karte „Neue Session“, neben „▶ Neue Session“ im Feature und in den
 * Ticket-Details neben dem Start. Gedrückt startet der Einstieg in einem
 * Worktree; ist einer vorausgewählt, steht sein Name da. Ohne Git aus, mit
 * dem Wort. Die Wahl hält der Store je Einstieg (`switchKey`). Als
 * `checkbox` ein Kästchen mit dem Wort statt des Schalters (Karte „Neue Session“).
 * Hinter dem Namen steht der Zustand des Worktrees wie im Reiter: „⑂ 07-slug ·
 * 2 Commits voraus“ (worktree-management/20), auch im zugänglichen Namen.
 */
import { computed } from 'vue'
import { worktreeName } from '../../../../shared/git/worktrees'
import { useMessages } from '../../composables/use-i18n'
import { NEW_WORKTREE, NO_WORKTREE, type StartSubject } from '../../sessions/worktree-choice'
import { worktreeStateAt } from '../../sessions/worktree-facts'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useWorktreesStore } from '../../stores/worktrees'
import WorktreeSwitchLabel from './WorktreeSwitchLabel.vue'

const props = defineProps<{
  subject: StartSubject
  disabled?: boolean | undefined
  /** Ein Kästchen vor dem Wort statt des gedrückten Knopfs. */
  checkbox?: boolean | undefined
}>()

const worktrees = useWorktreesStore()
const workflowState = useWorkflowStateStore()
/** Die Voreinstellung des Ordners: neue Sessions in einem neuen Worktree. */
const worktreeDefault = computed(() => workflowState.config?.worktreeDefault ?? false)
const t = useMessages()
const words = computed(() => t.value.sessionDialogs.newSession.worktree)

const choice = computed(() => worktrees.choiceFor(props.subject, worktreeDefault.value))
const pressed = computed(() => choice.value !== NO_WORKTREE)
/** Der Name eines vorhandenen Worktrees, wenn er gewählt ist. */
const name = computed(() => (pressed.value && choice.value !== NEW_WORKTREE ? worktreeName(choice.value) : undefined))
/** Sein Zustand als Wort; leer ohne gewählten vorhandenen Worktree oder solange er unbekannt ist. */
const state = computed(() =>
  name.value === undefined ? '' : worktreeStateAt(choice.value, worktrees.worktrees, workflowState.ticketProgressOf)
)
/** Der zugängliche Name mit Zustand; ohne vorhandenen Worktree der sichtbare Text. */
const accessibleName = computed(() => {
  if (name.value === undefined) return undefined
  return state.value ? words.value.switchNamedState(name.value, state.value) : words.value.switchNamed(name.value)
})
/** Ohne Git: das Wort, warum es nicht geht; solange der Hauptprozess schweigt, nichts. */
const unavailable = computed(() => (worktrees.support === 'none' ? words.value.unavailable['no-git'] : undefined))
/** Ohne Namen das Wort: warum es nicht geht, sonst „Worktree“. */
const word = computed(() => unavailable.value ?? words.value.label)
/** Gesperrt von außen oder ohne Worktrees (kein Git). */
const off = computed(() => props.disabled || !worktrees.available)
const checked = computed(() => worktrees.available && pressed.value)
/** Ohne Worktrees kein gedrückter Zustand, nur das Wort. */
const shownPressed = computed(() => (worktrees.available ? pressed.value : undefined))
</script>

<template>
  <label v-if="checkbox" class="worktree-switch worktree-check" :class="{ disabled: off }">
    <input
      type="checkbox"
      :checked="checked"
      :aria-label="accessibleName"
      :disabled="off"
      @change="worktrees.toggle(subject, worktreeDefault)"
    />
    <WorktreeSwitchLabel :name="name" :state="state" :word="word" />
  </label>
  <button
    v-else
    type="button"
    class="button worktree-switch"
    :aria-pressed="shownPressed"
    :aria-label="accessibleName"
    :disabled="off"
    @click="worktrees.toggle(subject, worktreeDefault)"
  >
    <WorktreeSwitchLabel :name="name" :state="state" :word="word" />
  </button>
</template>

<style scoped>
.worktree-switch {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
}

/* Als Kästchen: ruhig wie eine Zeile im Dialog, ohne Rahmen eines Knopfs. */
.worktree-check {
  color: var(--muted);
  font-size: var(--text-s);
  cursor: pointer;
}

.worktree-check:has(input:checked) {
  color: var(--text);
}

.worktree-check.disabled {
  cursor: default;
  opacity: 0.6;
}

.worktree-check input {
  margin: 0;
}

/* Gedrückt: ruhig getönt wie eine gewählte Zeile, kein zweites Licht neben dem Start. */
.worktree-switch[aria-pressed='true'] {
  color: var(--text);
  background: var(--selected);
  border-color: var(--line-accent);
}

.worktree-switch[aria-pressed='true']:hover:not(:disabled) {
  border-color: var(--accent);
}
</style>
