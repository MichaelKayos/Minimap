<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import type { SessionId } from '../../../../shared/brands'
import type { PaneId } from '../../../../shared/pane'
import { useViewStore } from '../../stores/view'
import PaneActions from '../frame/PaneActions.vue'
import SplitSessionButton from './SplitSessionButton.vue'
import NativeContext from './NativeContext.vue'
import { usePaneHandle } from '../../composables/use-pane-handle'
import NativeChatIdentity from './NativeChatIdentity.vue'

import type { SessionStatus } from '../../../../shared/session'
import type { NativeSnapshot } from '../../../../shared/sessions/native-session'
import type { NativeCapabilities } from '../../../../shared/sessions/native-provider'
import type { Draft } from '../../stores/native-chat'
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
}>()
const view = useViewStore()
const actions = useTemplateRef('actions')
const context = useTemplateRef('context')
defineExpose({ showContext: (button: HTMLElement) => context.value?.show(button) })
const handle = usePaneHandle(() => props.pane)
const highlighted = computed(() => view.isSplit && view.activePane === props.pane)
</script>
<template>
  <header v-bind="handle" :class="{ active: highlighted }" @contextmenu="actions?.openMenuAt($event)">
    <NativeChatIdentity :session-id="sessionId" :title="title" :status="status" :provider-id="snapshot?.providerId" />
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
    <PaneActions v-if="pane" ref="actions" :pane="pane" beside />
    <SplitSessionButton v-else />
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
