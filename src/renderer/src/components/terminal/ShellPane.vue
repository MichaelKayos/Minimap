<script setup lang="ts">
/**
 * Eine Shell in einem Feld (terminal/42, Plan `.scratch/terminal/specs/shell.md`,
 * Entscheidung 21): Kopfzeile mit Terminal-Zeichen, Titel, Zustand als Wort,
 * Shell und Startordner; rechts „Daneben“, Vergrößern, ⋯ und ✕. Darunter
 * die Stelle, an die EnvironmentView das Terminal der Shell hängt (`stage`).
 * ✕ schließt das Feld. „Terminal schließen“ steht im ⋯-Menü; bei einer
 * beendeten Shell steht „Neu öffnen“ in der Kopfzeile.
 */
import { computed, useTemplateRef, defineAsyncComponent } from 'vue'
import type { PaneId } from '../../../../shared/pane'
import { useMessages } from '../../composables/use-i18n'
import { usePaneHandle } from '../../composables/use-pane-handle'
import { useShellsStore, type ShellEntry } from '../../stores/shells'
import { shellReopenLabel, shellStateWord } from '../../terminal/shell-facts'
import { providerLabel } from '../../sessions/session-identity'
import AppIcon from '../ui/AppIcon.vue'
import PaneActions from '../frame/PaneActions.vue'

const NativeTerminalLink = defineAsyncComponent(() => import('../sessions/NativeTerminalLink.vue'))
const props = defineProps<{ shellId: string; pane: PaneId; current: boolean }>()

const shells = useShellsStore()
const t = useMessages()
const handle = usePaneHandle(() => props.pane)
const stage = useTemplateRef<HTMLElement>('stage')
const actions = useTemplateRef('actions')

const shell = computed<Omit<ShellEntry, 'id' | 'connected'>>(() => shells.byId(props.shellId) ?? { state: 'ended' })
const title = computed(() => shells.titleOf(props.shellId))
/** Der Startordner relativ zur Umgebung (terminal/47); der volle Pfad im Tooltip. */
const folder = computed(() => shells.folderOf(props.shellId))
const stateWord = computed(() => shellStateWord(shell.value, t.value.environment.shell))
/** Die Stelle für das Terminal, an die EnvironmentView es hängt. */
defineExpose({ stage })
</script>

<template>
  <div class="shell-pane" :class="{ current }">
    <header class="bar" :class="{ 'active-pane': current }" v-bind="handle" @contextmenu="actions?.openMenuAt($event)">
      <div class="identity">
        <h1 class="title" :title="title">
          <AppIcon name="terminal" />
          <bdi class="truncate">{{ title }}</bdi>
        </h1>
        <p class="facts inline-facts">
          <span class="state-word" :class="shell.state">{{ stateWord }}</span>
          <span v-if="shell.shell" class="fact">{{
            shell.agent ? providerLabel({ providerId: shell.agent }, t.providerSettings) : shell.shell
          }}</span>
          <span v-if="folder" class="fact folder truncate" :title="shell.folder">{{ folder }}</span>
        </p>
      </div>
      <div class="end">
        <NativeTerminalLink v-if="shell.agent" :id="shellId" />
        <button
          v-if="shell.state === 'ended' && !shell.agent"
          type="button"
          class="button reopen"
          @click="shells.reopen(shellId)"
        >
          {{ shellReopenLabel(shell) }}
        </button>
        <PaneActions ref="actions" :pane="pane" beside />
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
  gap: 12px;
  min-width: 0;
  padding: 0 12px;
  overflow: hidden;
  background: var(--sidebar);
  border-bottom: 1px solid var(--line);
  container-type: inline-size;
}

.bar.active-pane {
  background: var(--accent-bg);
  box-shadow: inset 0 2px var(--accent);
}

.end {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 6px;
}

/* Titel und Angaben in einer Zeile: Ordner und Anbieter kürzen zuerst, das Zustandswort bleibt. */
.identity {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.title bdi {
  min-width: 0;
}

.title {
  display: flex;
  flex: 0 1 auto;
  align-items: center;
  gap: 6px;
  min-width: 0;
  margin: 0;
  font-size: var(--text-base);
  font-weight: 670;
  line-height: 1.3;
}

.title :deep(svg) {
  flex: none;
  width: 16px;
  height: 16px;
  color: var(--muted);
}

.state-word {
  flex: none;
  color: var(--text);
  font-weight: 600;
}

.state-word.ended {
  color: var(--red);
}

.folder {
  font-family: var(--mono);
}

/* Im schmalen Feld fallen Ordner, dann Anbieter weg; das Zustandswort bleibt ganz stehen. */
@container (max-width: 420px) {
  .folder {
    display: none;
  }
}

@container (max-width: 300px) {
  .fact {
    display: none;
  }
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

/* Etwas, das die Shell annimmt, schwebt darüber (terminal/61), wie beim Terminal einer Session. */
.frame:has(.drop-ready) {
  outline: 2px solid var(--accent);
}

.stage {
  position: relative;
  min-width: 0;
  min-height: 0;
}
</style>
