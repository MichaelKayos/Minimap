<script setup lang="ts">
/**
 * Eine Shell in einem Feld (terminal/42, Plan `.scratch/terminal/specs/shell.md`,
 * Entscheidung 21): Kopfzeile mit Terminal-Zeichen, Titel, Zustand als Wort,
 * Shell und Startordner; rechts Vergrößern, ⋯ und ✕ wie an jedem Feld. Darunter
 * die Stelle, an die EnvironmentView das Terminal der Shell hängt (`stage`).
 * ✕ schließt bis terminal/43 nur das Feld; die Shell bleibt als Kachel.
 */
import { computed, useTemplateRef } from 'vue'
import type { PaneId } from '../../../../shared/pane'
import { useMessages } from '../../composables/use-i18n'
import { usePaneHandle } from '../../composables/use-pane-handle'
import { useShellsStore, type ShellEntry } from '../../stores/shells'
import { useTerminalsStore } from '../../stores/terminals'
import { useViewStore } from '../../stores/view'
import { shellStateWord, shellTitle } from '../../terminal/shell-facts'
import AppIcon from '../frame/AppIcon.vue'
import MaximizeButton from '../frame/MaximizeButton.vue'
import PaneMenu from '../frame/PaneMenu.vue'

const props = defineProps<{ shellId: string; pane: PaneId; current: boolean }>()

const shells = useShellsStore()
const terminals = useTerminalsStore()
const view = useViewStore()
const t = useMessages()
const handle = usePaneHandle(() => props.pane)
const stage = useTemplateRef<HTMLElement>('stage')

const shell = computed<Omit<ShellEntry, 'id' | 'connected'>>(() => shells.byId(props.shellId) ?? { state: 'ended' })
const title = computed(() => shellTitle(shell.value, t.value.environment.shell))
const stateWord = computed(() => shellStateWord(shell.value, t.value.environment.shell))

/** Die Stelle für das Terminal, an die EnvironmentView es hängt. */
defineExpose({ stage })
</script>

<template>
  <div class="shell-pane" :class="{ current }">
    <header class="bar" :class="{ 'active-pane': current }" v-bind="handle">
      <div class="identity">
        <h1 class="title" :title="title">
          <AppIcon name="terminal" />
          <bdi>{{ title }}</bdi>
        </h1>
        <p class="facts">
          <span class="state-word" :class="shell.state">{{ stateWord }}</span>
          <span v-if="shell.shell" class="fact">{{ shell.shell }}</span>
          <span v-if="shell.folder" class="fact folder" :title="shell.folder">{{ shell.folder }}</span>
        </p>
      </div>
      <div class="actions">
        <MaximizeButton :pane="pane" />
        <PaneMenu :pane="pane" :popup="false" />
        <button
          v-if="view.isSplit"
          type="button"
          class="button close-pane"
          :title="t.environment.pane.close"
          :aria-label="t.environment.pane.close"
          @click="terminals.closePane(pane)"
        >
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 4 8 8m0-8-8 8" /></svg>
        </button>
      </div>
    </header>
    <div class="frame">
      <div ref="stage" class="stage"></div>
    </div>
  </div>
</template>

<style scoped>
.shell-pane {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

/* So hoch wie die Kopfzeile einer Session: Die Kachel rechnet mit derselben Höhe (--header-height). */
.bar {
  box-sizing: border-box;
  display: flex;
  flex: 0 0 var(--header-height);
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
  min-width: 0;
  padding: 0 12px;
  overflow: hidden;
  background: var(--sidebar);
  border-bottom: 1px solid var(--line);
}

.bar.active-pane {
  background: var(--accent-bg);
  box-shadow: inset 0 2px var(--accent);
}

.identity,
.title bdi {
  min-width: 0;
}

.title {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  font-size: var(--text-l);
  font-weight: 670;
  line-height: 1.3;
}

.title bdi,
.folder {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.title :deep(svg) {
  flex: none;
  width: 16px;
  height: 16px;
  color: var(--muted);
}

.facts {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  margin: 3px 0 0;
  color: var(--muted);
  font-size: var(--text-s);
  white-space: nowrap;
}

.state-word {
  color: var(--text);
  font-weight: 600;
}

.state-word.ended {
  color: var(--red);
}

.fact::before {
  margin-inline-end: 6px;
  content: '·';
}

.folder {
  font-family: var(--mono);
}

.actions {
  display: flex;
  flex: none;
  align-items: center;
  gap: 4px;
}

.actions svg {
  width: 14px;
  height: 14px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.3;
  stroke-linecap: round;
}

.actions :deep(.button) {
  display: inline-flex;
  align-items: center;
  min-height: 29px;
  padding: 3px 7px;
  font-size: var(--text-s);
}

/* Wie der Rahmen des Terminals einer Session (PaneTerminal.vue). */
.frame {
  position: relative;
  flex: 1;
  min-height: 0;
  display: grid;
  margin: 8px;
  overflow: hidden;
}

.stage {
  position: relative;
  min-width: 0;
  min-height: 0;
}
</style>
