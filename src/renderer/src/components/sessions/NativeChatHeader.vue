<script setup lang="ts">
/**
 * Die Kopfzeile einer Agenten-Session: Identität, Status, Kontext, ■ Beenden und
 * ein ⋯, das Menü des Feldes mit Umbenennen, den Aktionen der Session und Beenden
 * (native-agent-sessions/80). Rechtsklick öffnet dasselbe Menü. Die gewählte Aktion
 * öffnet `NativeActionDialog`; Beenden und Löschen fragen wie auf der Kachel zurück.
 */
import { computed, inject, useTemplateRef } from 'vue'
import type { SessionId } from '../../../../shared/brands'
import type { PaneId } from '../../../../shared/pane'
import type { NativePaneCommand, NativePaneMenu } from '../../../../shared/pane-menu-commands'
import { useViewStore } from '../../stores/view'
import { useViewPanesStore } from '../../stores/view-panes'
import { useSessionsStore } from '../../stores/sessions'
import { deskKey } from '../../composables/use-native-desk'
import { useNativeEnd } from '../../composables/use-native-end'
import { useNativeArchive } from '../../composables/use-native-archive'
import { nativeEnd } from '../../sessions/native-end'
import MaximizeButton from '../frame/MaximizeButton.vue'
import PaneCloseButton from '../frame/PaneCloseButton.vue'
import PaneMenu from '../frame/PaneMenu.vue'
import SplitSessionButton from './SplitSessionButton.vue'
import NativeContext from './NativeContext.vue'
import NativeManagement from './NativeManagement.vue'
import NativeActionDialog from './NativeActionDialog.vue'
import { usePaneHandle } from '../../composables/use-pane-handle'
import NativeChatIdentity from './NativeChatIdentity.vue'
import NativeChatOrigin from './NativeChatOrigin.vue'

import type { SessionStatus } from '../../../../shared/session'
import type { NativeSnapshot } from '../../../../shared/sessions/native-session'
import type { NativeCapabilities } from '../../../../shared/sessions/native-provider'
import type { Draft } from '../../stores/native-chat'
import type { NativeRow } from '../../sessions/native-timeline'
const props = defineProps<{
  sessionId: SessionId
  title: string
  pane?: PaneId | undefined
  status: SessionStatus | undefined
  snapshot: NativeSnapshot | undefined
  capabilities?: NativeCapabilities | undefined
  viewOnly?: boolean
  observing?: boolean
  draft: Draft
  cwd?: string | undefined
  rows: NativeRow[]
}>()
const emit = defineEmits<{ focus: [] }>()
const view = useViewStore()
const viewPanes = useViewPanesStore()
const sessions = useSessionsStore()
const desk = inject(deskKey, null)
const menu = useTemplateRef('menu')
const dialog = useTemplateRef('dialog')
const context = useTemplateRef('context')
defineExpose({ showContext: (button: HTMLElement) => context.value?.show(button) })
const handle = usePaneHandle(() => props.pane)
const highlighted = computed(() => view.isSplit && view.activePane === props.pane)
const session = computed(() => sessions.sessions?.find(({ id }) => id === props.sessionId))
/** Die Rückfrage nennt den Titel der Session wie auf der Kachel, nicht den Ersatz der Kopfzeile. */
const own = computed(() => ({
  id: props.sessionId,
  title: session.value ? session.value.title : props.title,
  status: props.status
}))
const native = computed<NativePaneMenu>(() => {
  const end = nativeEnd(props.status)
  return {
    actions: !!props.snapshot,
    desk: !!desk,
    plan: !!props.draft.plan,
    viewOnly: !!props.viewOnly,
    ended: end.action === 'deleteHistory',
    archived: !!session.value?.archived,
    known: !!props.status,
    free: !end.blocked
  }
})
const { submit } = useNativeEnd()
const { toggle } = useNativeArchive()
function choose(command: NativePaneCommand, trigger: HTMLElement | null) {
  if (command === 'close' || command === 'delete-history') return void submit(own.value)
  if (command === 'archive' || command === 'unarchive')
    return void toggle({ id: props.sessionId, archived: command === 'unarchive' })
  dialog.value?.open(command, trigger)
}
</script>
<template>
  <header v-bind="handle" :class="{ active: highlighted }" @contextmenu="menu?.openAt($event)">
    <NativeChatIdentity :session-id="sessionId" :title="title" :status="status" :provider-id="snapshot?.providerId" />
    <NativeChatOrigin :session="session" />
    <slot />
    <NativeContext
      v-if="snapshot"
      ref="context"
      :snapshot="snapshot"
      :draft="draft"
      :cwd="cwd"
      :capabilities="capabilities"
      :view-only="viewOnly"
      :observing="observing"
    />
    <NativeManagement v-if="status && !native.ended" :session="own" />
    <div class="pane-actions">
      <SplitSessionButton :pane="pane" />
      <MaximizeButton v-if="pane" :pane="pane" />
      <PaneMenu ref="menu" :pane="pane" :session="session" :native="native" @native="choose" />
      <PaneCloseButton
        v-if="pane"
        :pane="pane"
        :show-close="viewPanes.canClosePane(pane)"
        @close="viewPanes.closePane(pane)"
      />
    </div>
    <NativeActionDialog
      v-if="snapshot"
      ref="dialog"
      :snapshot="snapshot"
      :draft="draft"
      :title="title"
      :rows="rows"
      :cwd="cwd"
      :disabled="!!viewOnly"
      :capabilities="capabilities"
      @focus="emit('focus')"
    />
  </header>
</template>
<style scoped>
header {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex: none;
  padding-inline: 12px;
  height: var(--header-height, 40px);
  border-bottom: 1px solid var(--line);
  background: var(--sidebar);
}
.pane-actions {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 4px;
}
header.active {
  background: var(--accent-bg);
  border-top: 2px solid var(--accent);
}
@container (max-width:355px) {
  header :deep(.split-session) {
    display: none;
  }
}
@container (max-width:420px) {
  header {
    padding-inline: 6px;
    gap: 2px;
  }
}
</style>
