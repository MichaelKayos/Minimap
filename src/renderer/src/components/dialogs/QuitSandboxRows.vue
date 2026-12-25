<script setup lang="ts">
import type { QuitSandbox, QuitSandboxChoice } from '../../../../shared/sandbox/quitting'
import { useMessages } from '../../composables/use-i18n'
import { lossTexts, workTexts } from '../../start/sandbox-texts'

/**
 * Die Sandbox-Projekte in der Rückfrage beim Beenden (sandbox-projekt/09): je Zeile Name, Zustand als Wort und die
 * Wahl Löschen | Behalten …. Wo jemand außerhalb von Minimap arbeitet, bleibt der Ordner ohne Wahl.
 */
defineProps<{ sandboxes: QuitSandbox[] }>()
const choices = defineModel<Record<string, QuitSandboxChoice>>({ required: true })
const t = useMessages()

const choose = (id: string, choice: QuitSandboxChoice) => (choices.value = { ...choices.value, [id]: choice })

/** Was darin gerade läuft, je Art ein Wort. */
const workIn = (row: QuitSandbox): { text: string; state: string }[] => [
  ...(row.stays ? [{ text: t.value.sandbox.orphan.outside, state: 'status-needs-you' }] : []),
  ...workTexts(t.value, row).map((text) => ({ text, state: 'status-running' }))
]

const removeText = (row: QuitSandbox): string =>
  workTexts(t.value, row).length > 0 ? t.value.sandbox.quit.stopAndRemove : t.value.sandbox.orphan.remove

/** Was verloren ginge, mit denselben Worten wie auf der Startseite. */
const lossOf = ({ changes, worktrees }: QuitSandbox): string[] =>
  lossTexts(t.value, changes === null ? { reason: 'unknown' } : { total: changes + worktrees, worktrees })
</script>

<template>
  <ul class="sandbox-rows">
    <li v-for="row in sandboxes" :key="row.id" class="sandbox-row">
      <span class="label">
        <span class="name truncate" :title="row.name">{{ row.name }}</span>
        <span class="details">
          <span v-for="{ text, state } in workIn(row)" :key="text" class="status-label" :class="state">
            <span class="status-dot" aria-hidden="true"></span>
            <span class="status-word">{{ text }}</span>
          </span>
          <span v-for="text in lossOf(row)" :key="text">{{ text }}</span>
        </span>
      </span>
      <span v-if="row.stays" class="stays">{{ t.sandbox.quit.stays }}</span>
      <span v-else class="segmented" role="group" :aria-label="t.sandbox.quit.choiceOf(row.name)">
        <button type="button" :aria-pressed="choices[row.id] === 'remove'" @click="choose(row.id, 'remove')">
          {{ removeText(row) }}
        </button>
        <button type="button" :aria-pressed="choices[row.id] === 'keep'" @click="choose(row.id, 'keep')">
          {{ t.sandbox.orphan.keep }}
        </button>
      </span>
    </li>
  </ul>
</template>

<style scoped>
.sandbox-rows {
  display: grid;
  max-height: 320px;
  margin: 0;
  padding: 0;
  overflow-y: auto;
  list-style: none;
}

/* Linien wie Kopf und Knopfleiste, Text auf ihrer Kante: kein eigener Rahmen im Rahmen des Dialogs. */
.detail + .sandbox-rows {
  border-top: 1px solid var(--line);
}

.sandbox-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 16px;
  padding: 10px 16px;
}

.sandbox-row + .sandbox-row {
  border-top: 1px solid var(--line);
}

.label {
  display: grid;
  flex: 1 1 220px;
  gap: 2px;
  min-width: 0;
}

.name {
  font-weight: 650;
}

.details {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  margin-left: -15px;
  color: var(--muted);
  font-size: var(--text-s);
  /* Wie auf der Karte (StartCardDetails.vue): kein Punkt am Anfang einer umbrochenen Zeile. */
  clip-path: inset(0 0 0 15px);
}

.details > :first-child {
  margin-left: 15px;
}

.details > :not(:first-child)::before {
  display: inline-block;
  flex: none;
  width: 15px;
  color: var(--hidden);
  text-align: center;
  content: '·';
}

.details > .status-label:not(:first-child)::before {
  margin-right: -5px;
}

.segmented > button {
  font-size: var(--text-s);
}

.stays {
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
