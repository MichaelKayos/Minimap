<script setup lang="ts">
/**
 * Eine Projektdatei im Abschnitt *Im Projekt* der Gruppe „MCP-Server“ (mcp-server/08 aus dem Clickdummy 02, Q11, Q13,
 * Q29): der Zustand jedes eigenen Eintrags als Wort und „Einrichten …“ oder „Entfernen …“. Beide öffnen erst den Diff
 * (`McpProjectDiff.vue`); geschrieben wird nach Bestätigung, über `apply`. Ein abweichender Eintrag wird nur ersetzt,
 * wenn der Nutzer „Ersetzen“ im Diff bestätigt. Hat sich die Datei nach dem Diff geändert (`file-changed`), bleibt der
 * Dialog mit dem neuen Stand offen. Eine ungültige Datei zeigt nur das Wort, ohne Knöpfe. Wo der Agent die Datei nur
 * unter einer Bedingung liest (Codex in vertrauten Projekten, 10), nennt eine ruhige Zeile sie.
 */
import { computed, ref } from 'vue'
import {
  PROJECT_SERVERS,
  projectEntryName,
  type ProjectFileStatus,
  type ProjectSetupAction,
  type ProjectSetupCommand,
  type ProjectSetupResult
} from '../../../../shared/mcp/project-setup'
import { useMessages } from '../../composables/use-i18n'
import McpProjectDiff from './McpProjectDiff.vue'

const props = defineProps<{
  /** Der Name des Ordners der Umgebung, für den Untertitel des Diffs. */
  folder: string
  file: ProjectFileStatus
  /** Schreibt nach Bestätigung; `undefined`, wenn die Anfrage nicht ankam. */
  apply: (command: ProjectSetupCommand) => Promise<ProjectSetupResult | undefined>
  /** Der Diff steht beim Erscheinen offen (für den Clickdummy). */
  asking?: ProjectSetupAction | undefined
}>()

const t = useMessages()
const words = computed(() => t.value.mcpServer)
const asking = ref(props.asking)
const changed = ref(false)
const busy = ref(false)

const ready = computed(() => (props.file.state === 'ready' ? props.file : undefined))
const trust = computed(() => words.value.project.trust(props.file.file))
const modified = computed(() => PROJECT_SERVERS.some((server) => ready.value?.entries[server] === 'modified'))
const diffOf = (action: ProjectSetupAction) => (action === 'remove' ? ready.value?.remove : ready.value?.setUp)

const dialog = computed(() => {
  const file = ready.value
  const action = asking.value
  const view = action && diffOf(action)
  if (!file || !action || !view) return undefined
  const diff = words.value.diff
  if (action === 'remove') return { title: diff.removeTitle(file.file), confirm: diff.remove, danger: true, view }
  if (modified.value) return { title: diff.replaceTitle, confirm: diff.replace, danger: true, view }
  const title = file.exists ? diff.setUpTitle(file.file) : diff.createTitle(file.file)
  return { title, confirm: diff.setUp, danger: false, view }
})

function close(): void {
  asking.value = undefined
  changed.value = false
}

async function confirm(): Promise<void> {
  const file = ready.value
  const action = asking.value
  if (!file || !action || busy.value) return
  busy.value = true
  const replace = action === 'set-up' && modified.value
  const result = await props.apply({ file: file.file, action, version: file.version, replace })
  busy.value = false
  // Der neue Stand ist schon gelesen: Bleibt etwas zu tun, zeigt der Dialog seinen Diff.
  if (result && 'reason' in result && result.reason === 'file-changed' && diffOf(action)) changed.value = true
  else close()
}
</script>

<template>
  <div class="project-file" role="group" :aria-label="file.file" :data-file="file.file">
    <div class="file-head settings-line">
      <span class="file">
        <code>{{ file.file }}</code>
        <span v-if="!ready" class="note invalid">{{ words.project.invalid }}</span>
        <span v-else-if="!ready.exists" class="note">{{ words.project.noFile }}</span>
      </span>
      <span v-if="ready" class="control-row">
        <button v-if="ready.setUp" type="button" class="button" aria-haspopup="dialog" @click="asking = 'set-up'">
          {{ words.project.setUp }}
        </button>
        <button
          v-if="ready.remove"
          type="button"
          class="button quiet"
          aria-haspopup="dialog"
          @click="asking = 'remove'"
        >
          {{ words.project.remove }}
        </button>
      </span>
    </div>
    <p v-if="trust" class="trust">{{ trust }}</p>
    <ul v-if="ready" class="entries">
      <li v-for="server in PROJECT_SERVERS" :key="server" :data-entry-state="ready.entries[server]">
        <code>{{ projectEntryName(server) }}</code>
        <span class="state" :class="{ modified: ready.entries[server] === 'modified' }">{{
          words.project.states[ready.entries[server]]
        }}</span>
      </li>
    </ul>
  </div>
  <McpProjectDiff
    v-if="dialog"
    :title="dialog.title"
    :path="`${folder}/${file.file}`"
    :confirm="dialog.confirm"
    :danger="dialog.danger"
    :view="dialog.view"
    :changed="changed"
    :busy="busy"
    @confirm="confirm"
    @close="close"
  />
</template>

<style scoped>
/* Mehrere Dateien (Claude Code, Codex, Gemini CLI): Abstand, damit jede als eigener Block liest. */
.project-file + .project-file {
  margin-top: 16px;
}

.file {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 10px;
  min-width: 0;
}

.file code,
.entries code {
  font: var(--text-s) var(--mono);
  overflow-wrap: anywhere;
}

.file code {
  color: var(--text);
  font-weight: 600;
}

.note,
.trust {
  color: var(--muted);
}

/* Wann der Agent die Datei liest (Codex, Gemini CLI): eine ruhige Zeile unter dem Namen. */
.trust {
  margin: 0 0 4px;
  font-size: var(--text-s);
}

/* Minimap schreibt nicht in die Datei; das wartet auf den Nutzer, ist aber kein Fehler der App (Q27). */
.note.invalid {
  color: var(--text);
  font-weight: 600;
}

.entries {
  margin: 4px 0 0;
  padding: 0;
  list-style: none;
  border-top: 1px solid var(--line);
}

.entries li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 4px 12px;
  min-height: 36px;
  padding: 4px 0;
  border-bottom: 1px solid var(--line);
}

.state {
  color: var(--muted);
  white-space: nowrap;
}

/* „abweichend“ wartet auf den Nutzer, ist aber kein Fehler: Text statt Grau, ohne Farbe. */
.state.modified {
  color: var(--text);
  font-weight: 600;
}
</style>
