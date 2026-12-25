<script setup lang="ts">
/**
 * Der Reiter „Sessions“ der Seitenleiste (sessions/42): die Sessions des
 * Ordners als Baum. Ein Suchfeld hat er nicht mehr; `/` öffnet die Suche mit
 * „Sessions“ (suche/07). Zeilen zeigen nur
 * den Status-Punkt; das Wort steht im `aria-label` und im Tooltip. Ein Klick
 * öffnet eine Session im Vollbild, Rechtsklick zeigt das Kontextmenü.
 * Eine oberste Session lässt sich auf eine Feature- oder Ticket-Zeile ziehen
 * und hängt danach dort, auf „Ohne Ticket“ an nichts mehr (sessions/54,
 * sessions/55); „Verknüpfen …“ im Kontextmenü öffnet die Auswahl. Ganz
 * unten stehen die Shells des Fensters unter „Terminals“ (terminal/45); ein
 * Klick öffnet sie wie ihre Kachel.
 */
import { useTemplateRef } from 'vue'
import type { Session } from '../../../../shared/session'
import { useMessages } from '../../composables/use-i18n'
import { useSessionNodes } from '../../composables/use-session-nodes'
import { provideHintFit } from '../../composables/use-hint-fit'
import { useSessionTreeArchive } from '../../composables/use-session-tree-archive'
import { useSessionTreeControls } from '../../composables/use-session-tree-controls'
import { useSessionTreeDrag } from '../../composables/use-session-tree-drag'
import { useSessionTreeFocus } from '../../composables/use-session-tree-focus'
import { useSessionTreeFolds } from '../../composables/use-session-tree-folds'
import { treeRowLabels } from '../../sessions/session-tree-labels'
import { useSessionTreeOpen } from '../../composables/use-session-tree-open'
import { useSessionTreeTip } from '../../composables/use-session-tree-tip'
import { withMovedKey } from '../../sessions/session-tree-rows'
import { useAgentMarksStore } from '../../stores/agent-marks'
import { useSessionsStore } from '../../stores/sessions'
import { useShellsStore } from '../../stores/shells'
import { useTerminalsStore } from '../../stores/terminals'
import { useDialogsStore } from '../../stores/dialogs'
import { useDrawerStore } from '../../stores/drawer'
import { useViewTabsStore } from '../../stores/view-tabs'
import { useViewOpenStore } from '../../stores/view-open'
import { useNewTabClick } from '../../composables/use-new-tab-click'
import { useShowAlone } from '../../composables/use-show-alone'
import SessionTreeEmpty from './SessionTreeEmpty.vue'
import SessionTreeRow from './SessionTreeRow.vue'
import SessionTreeRowError from './SessionTreeRowError.vue'
import SessionTreeTip from './SessionTreeTip.vue'
import UnreadAccounts from './UnreadAccounts.vue'
import ContextMenu from '../ui/ContextMenu.vue'
import SessionFilterChip from './SessionFilterChip.vue'
import { useSessionFilters } from '../../stores/session-filters'

const props = defineProps<{
  currentId?: string | undefined
  /** Bezug für die gemerkten zugeklappten Zeilen; ohne sie gilt der Zustand nur, solange das Fenster offen ist. */
  environmentPath?: string | undefined
}>()
const emit = defineEmits<{
  open: [session: Session]
  'open-beside': [session: Session]
  'open-ticket': [path: string]
  'new-ticket-session': [path: string]
  'new-feature-session': [id: string]
  'new-session': []
}>()

const store = useSessionsStore()
const marks = useAgentMarksStore()
const filters = useSessionFilters()
const shells = useShellsStore()
const terminals = useTerminalsStore()
const drawer = useDrawerStore()
const dialogs = useDialogsStore()
const mainViewTabs = useViewTabsStore()
const mainViewOpen = useViewOpenStore()
const { openSessionInNewTab, openShellInNewTab } = useShowAlone()
const t = useMessages()
// Ein ResizeObserver für die Hinweise aller Zeilen, nicht einer je Zeile (`useHintFit`).
provideHintFit()

/** Der leere Baum mit seinem Knopf „Neue Session“. */
const empty = useTemplateRef('empty')

const { nodes, hasEntries } = useSessionNodes()
const folds = useSessionTreeFolds(() => props.environmentPath, nodes)
const { rows, setOpen, toggle, collapseAll } = folds
const focus = useSessionTreeFocus({
  tree: useTemplateRef('tree'),
  nodes,
  folds,
  currentId: () => props.currentId,
  scheduleTip: (row, element) => scheduleTip(row, element)
})
const { focusKey, currentKey, activeKey, rowOf, focusRow, focusedRow, reveal, carry } = focus

// ---------- Texte je Zeile ----------

const archiving = useSessionTreeArchive()
const inField = (session: Session): boolean => mainViewTabs.sessionsInPanes.has(session.id)
const { shellWord, inFieldRow, currentRow, labelOf, busyWord } = treeRowLabels({
  words: () => t.value,
  inField,
  shellInField: (id) => shells.paneOf(id) !== undefined,
  shell: (id) => shells.byId(id),
  shellHasKeys: (id) => shells.hasKeys(id),
  currentKey: () => currentKey.value,
  sessionBusy: archiving.sessionBusyWord,
  foldArchiving: (key) => archiving.archivingFolds.value.has(key)
})
const { tip, tipNode, tipShellWord, scheduleTip, scrolled, hideTip } = useSessionTreeTip({
  rowOf,
  menuOpen: () => !!menu.value,
  shellWord
})
const { linkDrag, draggableRow, dragStarted, dragEnded } = useSessionTreeDrag({ inField, inFieldRow, hideTip })

// ---------- Öffnen ----------

const { describedBy, failedId, failures, openSession, newTerminal, retry, activate, clicked, auxclicked, failedHere } =
  useSessionTreeOpen({
    sessions: () => store.sessions,
    attached: (id) => terminals.openIds.includes(id),
    open: (session) => emit('open', session),
    openInNewTab: (target) =>
      'session' in target ? void openSessionInNewTab(target.session) : void openShellInNewTab(target.shell),
    newTabClick: useNewTabClick(),
    showShell: (id) => mainViewOpen.showAlone({ kind: 'shell', shell: id }),
    closeDrawer: () => drawer.close({ focusWorkspace: true }),
    openShellHere: () => shells.openHere(),
    focusKey,
    focusRow,
    setOpen,
    toggle,
    hideTip,
    tipKey: () => tipNode.value?.key,
    carry: (renamed) => {
      carry(renamed)
      menu.value = withMovedKey(menu.value, renamed)
      tip.value = withMovedKey(tip.value, renamed)
    }
  })

// ---------- Tastatur und Kontextmenü ----------

const { navigate, focusTree, menu, menuView, showMenu, closeMenu } = useSessionTreeControls({
  focus,
  folds,
  archiving,
  activate,
  hideTip,
  labelOf,
  openSession,
  newTerminal,
  openSearch: () => void dialogs.openAppSearch('sessions'),
  emit,
  focusEmptyAction: () => !!empty.value?.focusAction()
})

defineExpose({ focusTree, collapseAll, reveal })
</script>

<template>
  <div class="session-tree-panel">
    <SessionFilterChip v-if="filters.active" />
    <div class="scroller" @scroll="scrolled">
      <p v-if="failedId" id="session-tree-error" :key="failures" class="visually-hidden" role="alert">
        {{ t.sidebar.cannotOpen }} {{ t.sidebar.retryHint }}
      </p>
      <UnreadAccounts />
      <SessionTreeEmpty v-if="!hasEntries" ref="empty" @new-session="emit('new-session')" />
      <ul
        id="session-tree"
        ref="tree"
        role="tree"
        :aria-label="t.sidebar.sessions"
        @keydown="navigate"
        @mouseleave="hideTip"
        @mousedown="hideTip"
      >
        <template v-for="row in rows" :key="row.node.key">
          <SessionTreeRow
            :row="row"
            :active="row.node.key === activeKey"
            :current="currentRow(row)"
            :in-field="inFieldRow(row)"
            :busy="busyWord(row.node)"
            :draggable="draggableRow(row)"
            :data-agent-mark="row.node.kind === 'session' ? marks.session(row.node.session.id) : undefined"
            :aria-label="labelOf(row)"
            :aria-describedby="describedBy(row)"
            :class="{ 'drop-target': row.node.key === linkDrag.dropKey.value }"
            @open-ticket="emit('open-ticket', $event)"
            @new-terminal="newTerminal(row.node)"
            @click="clicked(row, $event)"
            @auxclick="auxclicked(row, $event)"
            @contextmenu.prevent="showMenu(row, $event.clientX, $event.clientY)"
            @mouseenter="scheduleTip(row, $event.currentTarget as HTMLElement)"
            @dragstart="dragStarted(row, $event)"
            @dragend="dragEnded"
            @dragover="linkDrag.over(row, $event)"
            @dragleave="linkDrag.leave(row)"
            @drop="linkDrag.drop(row, $event)"
            @focus="focusedRow(row, $event)"
            @blur="hideTip"
          />
          <SessionTreeRowError v-if="failedHere(row)" @retry="retry(row.node.session.id)" />
        </template>
      </ul>
    </div>
    <SessionTreeTip
      v-if="tip && tipNode"
      ref="tipBox"
      :node="tipNode"
      :top="tip.top"
      :left="tip.left"
      :shell-word="tipShellWord"
    />
    <ContextMenu
      v-if="menu && menuView"
      :key="menu.id"
      :items="menuView.items"
      :x="menu.x"
      :y="menu.y"
      :label="menuView.label"
      :focus-first="menu.keyboard"
      @close="closeMenu"
    />
  </div>
</template>

<style scoped>
.session-tree-panel {
  --sidebar-row-end: 4px;
  --sidebar-action-inset: 2px;
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.scroller {
  flex: 1;
  min-height: 0;
  overflow: auto;
  scrollbar-gutter: stable;
}

ul {
  margin: 0;
  padding: 0 var(--sidebar-row-end) 8px 8px;
  list-style: none;
}

/* Eine Feature- oder Ticket-Zeile, die die gezogene Session aufnähme. */
.drop-target {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
  background: var(--selected);
}
</style>
