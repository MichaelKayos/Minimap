<script setup lang="ts">
import { defineAsyncComponent, computed } from 'vue'
import { X } from '@lucide/vue'
import type { Companion } from '../../composables/use-native-desk'
import { useMessages } from '../../composables/use-i18n'
import type { NativeSnapshot } from '../../../../shared/sessions/native-session'

const NativePreview = defineAsyncComponent(() => import('./NativePreview.vue'))
const NativeTeam = defineAsyncComponent(() => import('./NativeTeam.vue'))
const NativeChangesDialog = defineAsyncComponent(() => import('./NativeChangesDialog.vue'))
const NativePlanPanel = defineAsyncComponent(() => import('./NativePlanPanel.vue'))
const NativeEnvironment = defineAsyncComponent(() => import('./NativeEnvironment.vue'))

import type { DeskProps } from '../../composables/use-native-desk'
const props = defineProps<
  DeskProps & {
    active: Companion
    visited: Companion[]
    collapsed: boolean
    snapshot: NativeSnapshot
  }
>()
const emit = defineEmits<{ finish: [key: Companion, focus?: boolean]; implement: []; dismiss: [] }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeDesk)
const visiblePlan = computed(() => (props.active === 'plan' ? props.planPanel : undefined))
function finish(key: Companion, focus?: boolean) {
  emit('finish', key, focus)
}
</script>
<template>
  <div class="surface">
    <NativePreview
      v-if="active === 'preview'"
      docked
      :hidden="collapsed"
      :snapshot="snapshot"
      :draft="draft"
      :title="title"
      :capabilities="capabilities"
      :disabled="disabled"
      @close="finish('preview', $event)"
    />
    <NativeTeam
      v-if="visited.includes('team')"
      v-show="active === 'team'"
      docked
      :snapshot="snapshot"
      :draft="draft"
      :title="title"
      :cwd="cwd"
      :disabled="busy"
      @close="finish('team')"
      @navigate="finish('team')"
    />
    <NativeChangesDialog
      v-if="visited.includes('changes')"
      v-show="active === 'changes'"
      docked
      :snapshot="snapshot"
      :disabled="busy"
      @close="finish('changes', $event)"
    />
    <NativeEnvironment
      v-if="visited.includes('environment')"
      v-show="active === 'environment'"
      :active="active === 'environment'"
      :snapshot="snapshot"
      :cwd="cwd"
    />
    <div v-if="visiblePlan" class="plan-pane">
      <button class="button quiet" type="button" @click="finish('plan')"><X :size="14" />{{ t.returnPlan }}</button>
      <NativePlanPanel
        v-bind="visiblePlan"
        @implement="emit('implement')"
        @dismiss="
          emit('dismiss');
          finish('plan')
        "
      />
    </div>
  </div>
</template>
<style scoped>
.surface {
  flex: 1;
  min-height: 0;
  min-width: 0;
  position: relative;
  overflow: auto;
}
.surface > :deep(dialog.modal-dialog[open]) {
  position: relative;
  inset: auto;
  margin: 0;
  border: 0;
  border-radius: 0;
  width: 100%;
  height: 100%;
  max-height: 100%;
  max-width: 100%;
  overflow: auto;
}

.plan-pane {
  padding: 10px;
}

@container desk (max-width:720px) {
  .surface :deep(.changes-dialog .body) {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr);
  }
  .surface :deep(.team-body) {
    display: block;
  }
  .surface :deep(.team .tasks) {
    border-left: 0;
    border-top: 1px solid var(--line);
  }
}
</style>
