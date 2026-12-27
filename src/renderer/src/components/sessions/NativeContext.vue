<script setup lang="ts">
import { useContextView } from '../../composables/use-context-view'
import { watch, computed, nextTick, shallowRef, useId, useTemplateRef, ref, defineAsyncComponent, toRef } from 'vue'
import { X, ChevronRight } from '@lucide/vue'
import type { NativeCapabilities } from '../../../../shared/sessions/native-provider'
import type { NativeSnapshot } from '../../../../shared/sessions/native-session'
import type { Draft } from '../../stores/native-chat'
import { useMessages } from '../../composables/use-i18n'
import NativeContextDetails from './NativeContextDetails.vue'
import NativeContextTransmitted from './NativeContextTransmitted.vue'
import NativeContextUsage from './NativeContextUsage.vue'
import NativeCompaction from './NativeCompaction.vue'
import NativePopover from './NativePopover.vue'

const props = defineProps<{
  snapshot: NativeSnapshot
  draft: Draft
  cwd?: string | undefined
  capabilities?: NativeCapabilities | undefined
  viewOnly?: boolean
  /** Eine andere Ansicht bedient die Session: Verdichten ist gesperrt (Ticket 71). */
  observing?: boolean
}>()
const NativeInventory = defineAsyncComponent(() => import('./NativeInventory.vue'))
const NativeContinuation = defineAsyncComponent(() => import('./NativeContinuation.vue'))
const inventory = ref(false)
/** Fortsetzung in einem neuen Chat (Ticket 70): immer angeboten, unabhängig von nativer Verdichtung. */
const continuing = ref(false)
const messages = useMessages()
const t = computed(() => messages.value.nativeOptions)
const anchor = shallowRef<HTMLElement>()
const trigger = useTemplateRef('trigger')
const closeButton = useTemplateRef('closeButton')
const id = useId()
const { view, percent } = useContextView(
  toRef(() => props.snapshot),
  toRef(() => props.draft)
)
watch(anchor, (button, _, cleanup) => {
  if (!button) return
  button.setAttribute('aria-expanded', 'true')
  button.setAttribute('aria-controls', id)
  cleanup(() => {
    button.setAttribute('aria-expanded', 'false')
    button.removeAttribute('aria-controls')
  })
})
const summary = computed(() => [percent.value, t.value.measure.states[view.value.state]].filter(Boolean).join(' · '))
function dismiss() {
  anchor.value = undefined
}
function close() {
  anchor.value?.focus({ preventScroll: true })
  dismiss()
}
function show(button: HTMLElement | null) {
  if (!button || anchor.value === button) return dismiss()
  anchor.value = button
  void nextTick(() => closeButton.value?.focus({ preventScroll: true }))
}
defineExpose({ show })
</script>
<template>
  <button
    v-if="snapshot.phase === 'ended'"
    ref="trigger"
    type="button"
    class="button quiet context"
    :aria-label="t.context"
    :aria-description="summary"
    aria-expanded="false"
    :title="summary"
    @click="show(trigger)"
  >
    {{ t.context }}
  </button>
  <NativePopover
    v-if="anchor"
    :anchor="anchor"
    :width="370"
    right
    :id="id"
    class="context-popup"
    role="region"
    :aria-label="t.context"
    @dismiss="dismiss"
  >
    <div class="top">
      <strong>{{ t.context }}</strong>
      <button ref="closeButton" type="button" class="icon-button close" :aria-label="t.close" @click="close">
        <X :size="14" aria-hidden="true" />
      </button>
    </div>
    <NativeContextUsage :snapshot="snapshot" :draft="draft" />
    <NativeContextTransmitted :session-id="snapshot.sessionId" />
    <NativeContextDetails :snapshot="snapshot" :draft="draft" :cwd="cwd" :view-only="viewOnly" />
    <NativeCompaction :snapshot="snapshot" :capabilities="capabilities" :observing="observing" :view-only="viewOnly">
      <button
        type="button"
        class="button continue"
        aria-haspopup="dialog"
        :disabled="viewOnly"
        @click="
          close();
          continuing = true
        "
      >
        {{ messages.nativeContinuation.action }}
      </button>
    </NativeCompaction>
    <button
      type="button"
      class="button quiet inventory"
      aria-haspopup="dialog"
      :disabled="viewOnly"
      @click="
        close();
        inventory = true
      "
    >
      {{ messages.nativeInventory.title }}<ChevronRight :size="12" aria-hidden="true" />
    </button>
  </NativePopover>
  <NativeInventory
    v-if="inventory"
    :snapshot="snapshot"
    :draft="draft"
    :capabilities="capabilities"
    :cwd="cwd"
    :view-only="viewOnly"
    @close="inventory = false"
  />
  <NativeContinuation
    v-if="continuing"
    :source="snapshot.sessionId"
    :provider-id="snapshot.providerId"
    :cwd="cwd"
    @close="continuing = false"
  />
</template>
<style scoped>
.context {
  font-size: var(--text-m);
  padding: 3px 6px;
  min-height: 28px;
  gap: 6px;
}
.continue {
  font-size: var(--text-m);
}
.inventory {
  margin-top: 10px;
  width: 100%;
  padding: 5px 0;
  justify-content: space-between;
  font-size: var(--text-m);
  color: var(--text);
}
.context[aria-expanded='true'] {
  background: var(--composer-control);
  color: var(--text);
}
.context-popup[popover] {
  padding: 10px 14px 14px;
  white-space: normal;
}
.top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.top {
  font-size: var(--text-base);
}
.context-popup :deep(svg) {
  max-width: 14px;
  max-height: 14px;
}
.close {
  margin-right: -4px;
  outline-offset: -2px;
}
</style>
