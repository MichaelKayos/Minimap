<script setup lang="ts">
import { computed, nextTick, useTemplateRef, watch, type Component } from 'vue'
import { Monitor, Files, Users, FolderTree, ListChecks, PanelRightClose, PanelRightOpen } from '@lucide/vue'
import type { PaneId } from '../../../../shared/pane'
import { useViewStore } from '../../stores/view'
import { useViewPanesStore } from '../../stores/view-panes'
import type { SessionId } from '../../../../shared/brands'
import type { NativeSnapshot } from '../../../../shared/sessions/native-session'
import { COMPANIONS, useNativeDesk, type Companion } from '../../composables/use-native-desk'
import { useMessages } from '../../composables/use-i18n'
import NativeCompanions from './NativeCompanions.vue'
import type { DeskProps } from '../../composables/use-native-desk'
const props = defineProps<
  DeskProps & {
    pane?: PaneId | undefined
    sessionId: SessionId
    snapshot: NativeSnapshot | undefined
  }
>()
const emit = defineEmits<{ focus: []; implement: []; dismiss: [] }>()
const messages = useMessages()
const t = computed(() => ({ ...messages.value.nativeActions, ...messages.value.nativeDesk }))
const { active, collapsed, visited, show, close } = useNativeDesk(
  props.sessionId,
  () => props.cwd,
  () => !!props.planPanel
)
const icons: Record<Companion, Component> = {
  preview: Monitor,
  changes: Files,
  team: Users,
  environment: FolderTree,
  plan: ListChecks
}
const choices = computed(() => COMPANIONS.filter((item) => item !== 'plan' || !!props.planPanel))
// Ein Workspace-Tab hinter dem vorderen bleibt gemountet (app-rahmen/92). Vor dem Wechsel muss sein
// nativer Chat-Gast trotzdem verschwinden und die Freigabe erlöschen.
const view = useViewStore()
const viewPanes = useViewPanesStore()
const hidden = computed(() => {
  if (!props.pane || active.value !== 'preview') return false
  if (!view.panes.some(({ id }) => id === props.pane)) return true
  return !!viewPanes.maximized && viewPanes.maximized !== props.pane
})
const desk = computed(() => (props.disabled || hidden.value ? undefined : active.value))
const inlinePlan = computed(() => (!collapsed.value && desk.value === 'plan' ? undefined : props.planPanel))
const visible = computed(() => !!desk.value && !collapsed.value)
const panel = useTemplateRef('panel')
function hide() {
  collapsed.value = true
  void nextTick(() => emit('focus'))
}
function finish(key: Companion, focus = false) {
  close(key)
  if (focus) void nextTick(() => emit('focus'))
}
watch([active, collapsed], () => {
  if (visible.value) void nextTick(() => panel.value?.focus({ preventScroll: true }))
})
</script>
<template>
  <div class="native-workspace" :class="{ expanded: visible }">
    <div class="lane"><slot :inline-plan="inlinePlan" /></div>
    <template v-if="desk && snapshot">
      <button
        v-if="collapsed"
        class="button restore-desk"
        type="button"
        :aria-label="t.restore"
        @click="collapsed = false"
      >
        <PanelRightOpen :size="14" />{{ t[desk] }}
      </button>
      <aside
        v-show="!collapsed"
        ref="panel"
        class="native-desk"
        :aria-label="t.workspace"
        tabindex="-1"
        @keydown.esc.self.prevent="hide"
      >
        <nav :aria-label="t.workspace">
          <button
            v-for="item of choices"
            :key="item"
            type="button"
            class="button quiet"
            :data-companion="item"
            :title="t[item]"
            :aria-label="t[item]"
            :aria-pressed="active === item"
            @click="show(item)"
          >
            <component :is="icons[item]" :size="15" aria-hidden="true" /><span v-if="active === item">{{
              t[item]
            }}</span>
          </button>
          <button class="button quiet square fold" type="button" :title="t.hide" :aria-label="t.hide" @click="hide">
            <PanelRightClose :size="15" />
          </button>
        </nav>
        <NativeCompanions
          :snapshot="snapshot"
          :draft="draft"
          :title="title"
          :cwd="cwd"
          :disabled="disabled"
          :busy="busy"
          :capabilities="capabilities"
          :plan-panel="planPanel"
          :active="desk"
          :visited="visited"
          :collapsed="collapsed"
          @finish="finish"
          @implement="emit('implement')"
          @dismiss="emit('dismiss')"
        />
      </aside>
    </template>
  </div>
</template>
<style scoped>
.native-workspace {
  display: flex;
  position: relative;
  min-width: 0;
  min-height: 0;
  flex: 1;
  container: workspace / inline-size;
}
.lane {
  display: flex;
  flex: 1;
  min-width: 0;
  min-height: 0;
}
.native-desk {
  width: 53%;
  min-width: 0;
  display: flex;
  flex-direction: column;
  background: var(--surface);
  border-left: 1px solid var(--line);
  container: desk / inline-size;
  outline: none;
}
nav {
  display: flex;
  align-items: center;
  gap: 3px;
  padding: 5px 8px;
  border-bottom: 1px solid var(--line);
  flex-wrap: wrap;
}
nav .button {
  min-height: 28px;
  padding: 3px 8px;
  font-size: var(--text-s);
  gap: 6px;
  color: var(--muted);
}
nav .button[aria-pressed='true'] {
  background: var(--selected);
  color: var(--accent);
}
.fold {
  margin-left: auto;
}
.restore-desk {
  position: absolute;
  right: 12px;
  top: 50px;
  z-index: 2;
  gap: 6px;
  font-size: var(--text-s);
  min-height: 28px;
}
@container workspace (max-width:820px) {
  .native-desk {
    position: absolute;
    inset: 0;
    z-index: 3;
    width: auto;
    border: 0;
  }
  .expanded > .lane {
    visibility: hidden;
  }
}
</style>
