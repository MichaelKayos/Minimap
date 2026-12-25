<script setup lang="ts">
/**
 * Die Rückfrage beim Beenden mit Sandbox-Projekten (sandbox-projekt/04). Beim Bauen eine Erweiterung von
 * QuitQuestionDialog.vue: je Sandbox mit Änderungen oder laufender Session eine Zeile mit ihren Zustandswörtern und
 * der Wahl Löschen | Behalten …; ein Ordner, in dem eine Session außerhalb von Minimap schreibt, bleibt ohne Wahl.
 * Vorgewählt ist Löschen, so wie der Nutzer es mit „Sandbox“ gewählt hat. Abbrechen beendet nichts.
 */
import { reactive } from 'vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import ModalDialog from '@src/renderer/src/components/ui/ModalDialog.vue'
import type { SandboxEntry } from './daten'
import type { SandboxTexts } from './texte'

export type SandboxChoice = 'remove' | 'keep'

const props = defineProps<{ sandboxes: SandboxEntry[]; t: SandboxTexts }>()
const emit = defineEmits<{ quit: [choices: Record<string, SandboxChoice>]; cancel: [] }>()

const choices = reactive<Record<string, SandboxChoice>>(
  Object.fromEntries(props.sandboxes.map((entry) => [entry.id, entry.outside ? 'keep' : 'remove']))
)
</script>

<template>
  <ModalDialog
    v-slot="{ close, answer }"
    once
    required
    class="modal-dialog question-dialog quit-question"
    role="alertdialog"
    aria-labelledby="sandbox-quit-title"
    @close="emit('cancel')"
  >
    <header class="dialog-heading">
      <h1 id="sandbox-quit-title">{{ t.quitTitle }}</h1>
      <button type="button" class="button quiet close" :aria-label="t.cancel" @click="close">
        <AppIcon name="close" />
      </button>
    </header>
    <ul class="rows">
      <li v-for="entry in sandboxes" :key="entry.id" class="row">
        <span class="label">
          <span class="name truncate" :title="entry.name">{{ entry.name }}</span>
          <span class="details">
            <span v-if="entry.outside" class="state-word status-label status-needs-you">
              <span class="status-dot" aria-hidden="true"></span>
              <span class="status-word">{{ t.outside }}</span>
            </span>
            <span v-else-if="entry.sessions" class="state-word status-label status-running">
              <span class="status-dot" aria-hidden="true"></span>
              <span class="status-word">{{ t.sessions(entry.sessions) }}</span>
            </span>
            <span>{{ entry.changes ? t.changes(entry.changes) : t.unchanged }}</span>
            <span v-if="entry.worktrees">{{ t.worktrees(entry.worktrees) }}</span>
          </span>
        </span>
        <span v-if="entry.outside" class="stays">{{ t.stays }}</span>
        <span v-else class="segmented" role="group" :aria-label="t.choiceOf(entry.name)">
          <button type="button" :aria-pressed="choices[entry.id] === 'remove'" @click="choices[entry.id] = 'remove'">
            {{ entry.sessions ? t.stopAndRemove : t.remove }}
          </button>
          <button type="button" :aria-pressed="choices[entry.id] === 'keep'" @click="choices[entry.id] = 'keep'">
            {{ t.keep }}
          </button>
        </span>
      </li>
    </ul>
    <div class="actions">
      <button type="button" class="button quiet cancel" autofocus @click="close">
        {{ t.cancel }} <kbd>Esc</kbd>
      </button>
      <button type="button" class="button primary" @click="answer(() => emit('quit', { ...choices }))">
        {{ t.quit }}
      </button>
    </div>
  </ModalDialog>
</template>

<style scoped>
/* Rahmen, Kopf und Knopfleiste: `modal-dialog` und `question-dialog` in styles/dialogs.css. */
.quit-question {
  width: min(640px, calc(100vw - 24px));
}

.rows {
  display: grid;
  max-height: 320px;
  margin: 0;
  padding: 0;
  overflow-y: auto;
  list-style: none;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

.row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 16px;
  padding: 10px 12px;
}

.row + .row {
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
  color: var(--muted);
  font-size: var(--text-s);
}

.details > * + *::before {
  content: '·';
  margin: 0 6px;
  color: var(--hidden);
}

.segmented > button {
  font-size: var(--text-s);
}

.stays {
  color: var(--muted);
  font-size: var(--text-s);
}
</style>
