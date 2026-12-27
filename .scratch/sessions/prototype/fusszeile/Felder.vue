<script setup lang="ts">
/**
 * Entwurf (sessions/65): der Hauptbereich mit einem bis vier Feldern, jedes mit einzeiliger Kopfzeile, einem
 * nachgebildeten Terminal (der Browser hat keines) und der neuen Fußzeile. Zustand und Randfälle kommen aus dem
 * Panel „Prototyp“ (zustaende.ts).
 */
import { computed, reactive, watch } from 'vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import { footerTexts } from './texte'
import { useClickdummy } from '@clickdummy/kit'
import PaneHeader from './PaneHeader.vue'
import PaneFooter from './PaneFooter.vue'
import {
  endedPane,
  leftPane,
  longNames,
  nearLimit,
  needsYouPane,
  rightPane,
  startingPane,
  type PaneData
} from './daten'

const workbench = useClickdummy()
const { state } = workbench

const layouts: Record<string, PaneData[]> = {
  geteilt: [leftPane, rightPane],
  eins: [leftPane],
  eingeklappt: [leftPane, rightPane],
  'braucht-dich': [needsYouPane, rightPane],
  startet: [startingPane, leftPane],
  beendet: [endedPane, rightPane],
  vier: [leftPane, needsYouPane, rightPane, endedPane]
}

function adjust(pane: PaneData): PaneData {
  let result = pane
  if (workbench.isOn('lange-namen') && pane.worktree) result = { ...result, ...longNames }
  if (workbench.isOn('limit-knapp') && result.usage?.sessionLimit)
    result = { ...result, usage: { ...result.usage, sessionLimit: nearLimit } }
  if (workbench.isOn('ohne-zahlen')) result = { ...result, usage: undefined }
  return result
}

const panes = computed(() => (layouts[state.value] ?? [leftPane, rightPane]).map(adjust))
/**
 * Jedes Feld merkt sich, ob seine Fußzeile eingeklappt ist; Vorgabe sind zwei Zeilen. Im Clickdummy je Titel in
 * localStorage („Zurücksetzen“ im Panel leert es), in der App je Feld mit dem Layout des Hauptbereichs.
 */
const storageKey = (pane: PaneData): string => `fusszeile:eingeklappt:${pane.title}`
const compact = reactive<Record<string, boolean>>({})
const isCompact = (pane: PaneData): boolean =>
  compact[pane.title] ?? (state.value === 'eingeklappt' || localStorage.getItem(storageKey(pane)) === '1')
function toggle(pane: PaneData): void {
  const next = !isCompact(pane)
  compact[pane.title] = next
  localStorage.setItem(storageKey(pane), next ? '1' : '0')
}
watch(state, () => {
  for (const title of Object.keys(compact)) delete compact[title]
})

/** Die Angaben in der Kopfzeile des Fensters: Aufwand des aktiven Feldes, Zahl zur Prüfung im Board. */
const f = footerTexts()
const activePane = computed(() => panes.value[0])

const claudeStatusline = computed(() => !workbench.isOn('ohne-claude-statuszeile'))

/** Die Statuszeile von Claude Code im Terminal, wie im Bild der Anfrage. */
function statusline(pane: PaneData): string[] {
  const u = pane.usage
  if (!u || !pane.model) return []
  const bar = (value: number): string => '█'.repeat(Math.round(value / 10)) + '░'.repeat(10 - Math.round(value / 10))
  return [
    `${pane.model} | effort ${pane.effort ?? ''} | branch ${pane.worktree?.branch ?? 'main'} (${pane.worktree?.changes ? `${pane.worktree.changes} uncommitted` : 'clean'})`,
    `cache warm 58m left | board ${pane.toReview ?? 0} to review | $${u.costUsd.toFixed(2)}`,
    u.sessionLimit ? `Session limit ${bar(u.sessionLimit.percent)} ${u.sessionLimit.percent}%` : '',
    u.weeklyLimit ? `Weekly limit  ${bar(u.weeklyLimit.percent)} ${u.weeklyLimit.percent}%` : '',
    `Context       ${bar(u.contextPercent)} ${u.contextPercent}%  ${Math.round(u.contextTokens / 1000)}k tokens`
  ].filter(Boolean)
}
</script>

<template>
  <div class="fenster">
  <div class="fensterleiste">
    <span class="ort"><AppIcon name="folder" class="small" />Minimap</span>
    <span class="angaben">
      <span v-if="activePane?.effort">{{ f.effort(activePane.effort) }}</span>
      <a v-if="activePane?.toReview" href="#" @click.prevent><AppIcon name="board" class="small" />{{ f.board(activePane.toReview) }}</a>
    </span>
  </div>
  <main class="felder" :style="{ '--count': panes.length }">
    <section v-for="(pane, index) in panes" :key="`${state}-${index}`" class="feld">
      <PaneHeader
        :title="pane.title"
        :status="pane.status"
        :active="panes.length > 1 && index === 0"
        :starting="pane === startingPane"
      />
      <div class="terminal" :class="{ empty: !pane.terminal.length }">
        <pre v-if="pane.terminal.length" class="chat">{{ pane.terminal.join('\n') }}</pre>
        <div v-if="pane.terminal.length" class="prompt">
          <pre class="rule">{{ '─'.repeat(120) }}</pre>
          <pre>❯ <span class="cursor"> </span></pre>
          <pre class="rule">{{ '─'.repeat(120) }}</pre>
          <pre v-if="claudeStatusline" class="claude-statusline">{{ statusline(pane).join('\n') }}</pre>
        </div>
        <span v-else class="spinner" aria-hidden="true"></span>
      </div>
      <PaneFooter
        v-if="pane !== startingPane"
        :pane="pane"
        :compact="isCompact(pane)"
        :language="workbench.language"
        @toggle="toggle(pane)"
      />
    </section>
  </main>
  </div>
</template>

<style scoped>
.fenster {
  display: flex;
  flex-direction: column;
  height: 100vh;
}

/* Steht für die rechte Seite der Titelzeile des Fensters (TitleBar.vue), nur mit den neuen Angaben. */
.fensterleiste {
  display: flex;
  flex: 0 0 36px;
  align-items: center;
  justify-content: space-between;
  padding-inline: 12px 150px;
  border-bottom: 1px solid var(--line);
  background: var(--sidebar);
  color: var(--muted);
  font-size: var(--text-s);
}

.fensterleiste .ort,
.fensterleiste a {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.fensterleiste .ort {
  color: var(--text);
  font-weight: 600;
}

.fensterleiste .angaben {
  display: flex;
  gap: 16px;
}

.fensterleiste a {
  color: var(--muted);
  text-decoration: none;
}

.fensterleiste a:hover {
  color: var(--text);
}

.felder {
  display: grid;
  flex: 1 1 auto;
  grid-template-columns: repeat(var(--count), minmax(0, 1fr));
  min-height: 0;
  background: var(--base);
}

.feld {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  border-inline-end: 1px solid var(--line);
}

.terminal {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  justify-content: space-between;
  min-height: 0;
  padding: 16px 20px 10px;
  overflow: hidden;
  background: var(--base);
  color: var(--text);
  font: 13px / 1.55 var(--mono);
}

.terminal.empty {
  align-items: center;
  justify-content: center;
}

.terminal pre {
  margin: 0;
  overflow: hidden;
  font: inherit;
  white-space: pre-wrap;
}

.terminal .rule {
  height: 1.55em;
  color: var(--line-strong);
  white-space: pre;
}

.cursor {
  outline: 1px solid var(--text);
}

.claude-statusline {
  margin-top: 4px;
  color: var(--muted);
}
</style>
