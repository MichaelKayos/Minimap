<script setup lang="ts">
/**
 * Die Kachel einer Shell im Raster (terminal/42, Plan `.scratch/terminal/specs/shell.md`,
 * Entscheidungen 2, 8 und 12): sichtbar ein Terminal, keine Session, mit dem
 * Zustand als Wort und ohne Ort. Darunter die Stelle, an die EnvironmentView das
 * Terminal der Shell hängt, solange sie in keinem Feld steht.
 */
import { computed, onUnmounted, useTemplateRef, watch } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useNewTabClick } from '../../composables/use-new-tab-click'
import { useShowAlone } from '../../composables/use-show-alone'
import { useSidebarDragSource } from '../../composables/use-sidebar-drag-source'
import { useDialogsStore } from '../../stores/dialogs'
import { useRightSidebarStore } from '../../stores/right-sidebar'
import type { ShellEntry } from '../../stores/shells'
import { useShellsStore } from '../../stores/shells'
import { shellReopenLabel, shellStateWord } from '../../terminal/shell-facts'
import { providerLabel } from '../../sessions/session-identity'
import AppIcon from '../ui/AppIcon.vue'
import ShellRowMenu from './ShellRowMenu.vue'

const props = defineProps<{ shell: ShellEntry }>()
const emit = defineEmits<{
  /** Die Stelle auf der Kachel für das Terminal der Shell, oder `undefined`: keine mehr. */
  slot: [shellId: string, element: HTMLElement | undefined]
}>()

const shells = useShellsStore()
const dialogs = useDialogsStore()
const t = useMessages()
const { focus, openShellInNewTab } = useShowAlone()
const newTabClick = useNewTabClick()
const title = computed(() => shells.titleOf(props.shell.id))
/** Der Startordner relativ zur Umgebung, klein unter dem Titel (terminal/47). */
const folder = computed(() => shells.folderOf(props.shell.id))
const stateWord = computed(() => shellStateWord(props.shell, t.value.environment.shell))
const inLayout = computed(() => shells.inArrangement.has(props.shell.id))
const sidebar = useRightSidebarStore()
const sidebarDrag = useSidebarDragSource()
const inSidebar = computed(() => sidebar.shellId === props.shell.id)

const slot = useTemplateRef('slot')
const menu = useTemplateRef('menu')
const openButton = useTemplateRef('openButton')
watch(slot, (element) => emit('slot', props.shell.id, element ?? undefined), { flush: 'post' })
onUnmounted(() => emit('slot', props.shell.id, undefined))

/** Ein Klick zeigt die Shell im losen Tab, Mod+Klick und Mittelklick in einem neuen (app-rahmen/92). */
async function open(event?: MouseEvent): Promise<void> {
  if (event && newTabClick(event)) return openShellInNewTab(props.shell.id)
  if (await shells.show(props.shell.id)) await focus()
}

function onAuxclick(event: MouseEvent): void {
  if (event.button !== 1) return
  event.preventDefault()
  void open(event)
}

/** ✕, offen wie beendet: Eine offene Shell fragt, solange in ihr ein Programm läuft (terminal/43). */
function close(): void {
  void shells.close(props.shell.id)
}
</script>

<template>
  <article
    class="tile shell openable has-live"
    :class="shell.state"
    @click="open($event)"
    @auxclick="onAuxclick"
    @contextmenu.prevent="menu?.openAt($event, shell.id, openButton)"
  >
    <div class="heading">
      <h2 class="title" :title="title">
        <AppIcon name="terminal" />
        <button
          ref="openButton"
          type="button"
          class="open-session truncate"
          :aria-label="t.environment.shell.openNamed(title)"
          v-bind="sidebarDrag.bind({ shellId: shell.id })"
          @click.stop="open($event)"
        >
          <span>{{ title }}</span>
        </button>
      </h2>
      <div class="heading-actions">
        <button
          type="button"
          class="icon-button"
          :aria-label="t.environment.shell.rename"
          :title="t.environment.shell.rename"
          @click.stop="dialogs.show({ kind: 'rename-shell', shellId: shell.id })"
        >
          <AppIcon name="rename" />
        </button>
        <button
          type="button"
          class="icon-button close-shell"
          :title="t.environment.shellClose.close"
          :aria-label="t.environment.shellClose.close"
          :disabled="shells.isLocked(shell.id)"
          @click.stop="close"
        >
          <svg class="line-icon small" viewBox="0 0 16 16" aria-hidden="true"><path d="m4 4 8 8m0-8-8 8" /></svg>
        </button>
      </div>
    </div>
    <p class="facts">
      <span class="state-word">{{ stateWord }}</span>
      <span v-if="shell.shell" class="kind">{{
        shell.agent ? providerLabel({ providerId: shell.agent }, t.providerSettings) : shell.shell
      }}</span>
    </p>
    <p v-if="folder" class="folder truncate" :title="shell.folder">{{ folder }}</p>
    <div ref="slot" class="live"></div>
    <footer class="tile-meta">
      <p class="in-layout" :hidden="!inLayout && !inSidebar">
        {{ inSidebar ? t.sidebar.inRightSidebar : t.environment.view.inLayout }}
      </p>
      <button
        v-if="shell.state === 'ended' && !shell.agent"
        type="button"
        class="button reopen"
        @click.stop="shells.reopen(shell.id)"
      >
        {{ shellReopenLabel(shell) }}
      </button>
    </footer>
    <ShellRowMenu ref="menu" />
  </article>
</template>

<style scoped>
/* Rahmen, Kopf, Fläche und Fußzeile wie eine Session-Kachel (`.tile` in styles/components.css), neutral gerahmt: Eine Shell hat keinen Status. */
.title {
  display: flex;
  align-items: center;
  gap: 6px;
}

.title :deep(svg) {
  flex: none;
  width: 15px;
  height: 15px;
  color: var(--muted);
}

.open-session {
  flex: 1;
  min-width: 0;
}

.heading-actions {
  display: flex;
  gap: 2px;
}

.facts {
  display: flex;
  flex-shrink: 0;
  gap: 8px;
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
}

.state-word {
  color: var(--text);
  font-weight: 600;
}

.ended .state-word {
  color: var(--red);
}

.folder {
  flex-shrink: 0;
  margin: 0;
  color: var(--muted);
  font-family: var(--mono);
  font-size: var(--text-s);
}

.kind::before {
  margin-inline-end: 8px;
  content: '·';
}

/* „Neu öffnen“ ist etwas höher als die Zeile einer Session-Kachel. */
.tile-meta {
  height: auto;
  min-height: 20px;
}

/* Wie im Clickdummy: rechts unten, klein. */
.reopen {
  min-height: 24px;
  margin-inline-start: auto;
  padding: 1px 9px;
  font-size: var(--text-s);
}

/* Etwas, das die Shell annimmt, schwebt darüber (terminal/61), wie beim Terminal einer Session. */
.live:has(.drop-ready) {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
}

/* Die letzte Ausgabe bleibt lesbar, etwas zurückgenommen. */
.ended .live {
  opacity: 0.72;
}
</style>
