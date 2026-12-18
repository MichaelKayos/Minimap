<script setup lang="ts">
import { contextPercent } from '../../util/format'
import { watch, computed, nextTick, shallowRef, useId, useTemplateRef, ref, defineAsyncComponent } from 'vue'
import { X, ChevronRight } from '@lucide/vue'
import type { NativeCapabilities } from '../../../../shared/sessions/native-provider'
import type { NativeSnapshot } from '../../../../shared/sessions/native-session'
import type { Draft } from '../../stores/native-chat'
import { currentLocale, useMessages } from '../../composables/use-i18n'
import NativeContextDetails from './NativeContextDetails.vue'
import NativePopover from './NativePopover.vue'

const props = defineProps<{
  snapshot: NativeSnapshot
  draft: Draft
  cwd?: string | undefined
  capabilities?: NativeCapabilities | undefined
  viewOnly?: boolean
}>()
const NativeInventory = defineAsyncComponent(() => import('./NativeInventory.vue'))
const inventory = ref(false)
const messages = useMessages()
const t = computed(() => messages.value.nativeOptions)
const anchor = shallowRef<HTMLElement>()
const trigger = useTemplateRef('trigger')
const closeButton = useTemplateRef('closeButton')
const id = useId()
const usage = computed(() => props.snapshot.contextUsage)
const percent = computed(() => contextPercent(usage.value))
watch(anchor, (button, _, cleanup) => {
  if (!button) return
  button.setAttribute('aria-expanded', 'true')
  button.setAttribute('aria-controls', id)
  cleanup(() => {
    button.setAttribute('aria-expanded', 'false')
    button.removeAttribute('aria-controls')
  })
})
const counts = computed(() => {
  const value = usage.value
  if (!value) return t.value.noUsage
  const format = new Intl.NumberFormat(currentLocale())
  return t.value.tokens(format.format(value.used), format.format(value.limit))
})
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
    :aria-description="[percent, counts].filter(Boolean).join(' · ')"
    aria-expanded="false"
    :title="counts"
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
    <div class="usage">
      <div class="caption"><span>{{ t.usage }}</span><b>{{ percent ?? '—' }}</b></div>
      <meter
        v-if="usage"
        :aria-label="t.usage"
        min="0"
        :max="usage.limit"
        :value="Math.min(usage.used, usage.limit)"
        :aria-valuetext="counts"
      />
      <small>{{ counts }}</small>
    </div>
    <NativeContextDetails :snapshot="snapshot" :draft="draft" :cwd="cwd" />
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
</template>
<style scoped>
.context {
  font-size: var(--text-m);
  padding: 3px 6px;
  min-height: 28px;
  gap: 6px;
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
b {
  font-variant-numeric: tabular-nums;
  color: var(--text);
}
.context-popup[popover] {
  padding: 10px 14px 14px;
  white-space: normal;
}
.top,
.caption {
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
.usage {
  display: grid;
  gap: 6px;
  margin: 6px 0 12px;
  border-bottom: 1px solid var(--composer-edge);
  padding-bottom: 12px;
}
small,
.caption {
  color: var(--composer-label);
  font-size: var(--text-s);
  font-weight: 400;
}
meter {
  width: 100%;
  background: var(--composer-edge);
}
meter::-webkit-meter-bar {
  background: var(--composer-edge);
}
</style>
