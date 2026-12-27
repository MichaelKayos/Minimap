<script setup lang="ts">
import { computed, shallowRef, useId } from 'vue'
import { ShieldCheck } from '@lucide/vue'
import type { Draft } from '../../sessions/native-queue'
import type { NativeDraft } from '../../../../shared/contract/native'
import type { NativeCapabilities } from '../../../../shared/sessions/native-provider'
import type { SessionId } from '../../../../shared/brands'
import type { OptionsState } from '../../sessions/native-options'
import { useNativeOptions, type OptionKind } from '../../composables/use-native-options'
import { useMessages } from '../../composables/use-i18n'
import { menuToggleKey } from '../../menus/menu-keyboard'
import { providerName } from '../../sessions/session-identity'
import NativeProviderMark from './NativeProviderMark.vue'
import NativeOptionMenu from './NativeOptionMenu.vue'
const props = defineProps<{
  sessionId: SessionId
  capabilities: NativeCapabilities
  snapshot: OptionsState
  draft: Draft
  busy: boolean
}>()
const emit = defineEmits<{ opening: [] }>()
const options = defineModel<NativeDraft['options']>({ required: true })
const messages = useMessages()
const t = computed(() => messages.value.nativeOptions)
const { effortLabel, profileLabel, hasEffort, choose, menu, pending, confirmFull, cancelFull } = useNativeOptions(
  props,
  options
)
const modelName = computed(() => [options.value.model, effortLabel.value].filter(Boolean).join(' · '))
// Der Anzeigename des Anbieters, nicht seine Kennung („Ollama“ statt „ollama“).
const selectionTitle = computed(() =>
  [providerName(props.snapshot.providerId, messages.value.providerSettings), t.value.selection, modelName.value].join(
    ' · '
  )
)
const opened = shallowRef<{ kind: Exclude<OptionKind, 'effort'>; anchor: HTMLElement; last: boolean }>()
const panelId = useId()
function trigger(kind: Exclude<OptionKind, 'effort'>) {
  const expanded = opened.value?.kind === kind
  function toggle(event: MouseEvent | KeyboardEvent) {
    const anchor = event.currentTarget
    if (!(anchor instanceof HTMLElement)) return
    if (event instanceof KeyboardEvent && !menuToggleKey(event.key)) return
    event.preventDefault()
    emit('opening')
    // Jedes Öffnen oder Schließen am Knopf verwirft eine offene Bestätigung (cli-aufrufe/40).
    cancelFull()
    opened.value = expanded
      ? undefined
      : { kind, anchor, last: event instanceof KeyboardEvent && event.key === 'ArrowUp' }
  }
  return {
    'aria-haspopup': 'menu' as const,
    'aria-expanded': expanded,
    'aria-controls': expanded ? panelId : undefined,
    onClick: toggle,
    onKeydown: toggle
  }
}
// Wartet die Wahl auf ihre Bestätigung, bleibt das Menü offen; Schließen bricht sie ab (cli-aufrufe/40).
function select(kind: OptionKind, key: string) {
  choose(kind, key)
  if (!pending.value) opened.value = undefined
}
function confirm() {
  confirmFull()
  opened.value?.anchor.focus({ preventScroll: true })
  opened.value = undefined
}
function dismiss() {
  cancelFull()
  opened.value = undefined
}
</script>
<template>
  <div class="native-options">
    <button
      type="button"
      class="button quiet access small"
      :disabled="busy"
      :aria-label="t.access + ' · ' + profileLabel"
      :title="t.access + ' · ' + profileLabel"
      v-bind="trigger('access')"
    >
      <ShieldCheck aria-hidden="true" /><span class="truncate">{{ profileLabel }}</span>
    </button>
    <button
      type="button"
      class="button quiet selection small"
      :disabled="busy"
      :aria-label="t.model + ' · ' + modelName"
      :title="selectionTitle"
      v-bind="trigger('selection')"
    >
      <NativeProviderMark :provider="snapshot.providerId" /><span>{{ options.model }}</span> <span
        v-if="effortLabel"
        class="level"
        >{{ effortLabel }}</span
      >
    </button>

    <NativeOptionMenu
      v-if="opened"
      :key="opened.kind"
      :id="panelId"
      :anchor="opened.anchor"
      :last="opened.last"
      :wide="opened.kind === 'access'"
      :groups="opened.kind === 'selection' && hasEffort ? [menu('selection'), menu('effort')] : [menu(opened.kind)]"
      @select="select"
      @confirm="confirm"
      @cancel="cancelFull"
      @dismiss="dismiss"
      ><NativeProviderMark :provider="snapshot.providerId"
    /></NativeOptionMenu>
  </div>
</template>
<style scoped>
.native-options {
  display: flex;
  flex: 1;
  align-items: center;
  min-width: 0;
  gap: 3px;
}
.native-options > .button {
  min-width: 0;
  gap: 4px;
  padding: 0 4px;
  color: var(--composer-label);
}
.native-options > .selection {
  margin-left: auto;
  gap: 7px;
  color: var(--text);
  padding-inline: 10px;
  flex: none;
  max-width: calc(100% - 32px);
  white-space: normal;
  overflow-wrap: anywhere;
  line-height: 1.35;
  flex-wrap: wrap;
  row-gap: 0;
}
.level {
  color: var(--muted);
}
.native-options > .access {
  min-width: 28px;
}
@container (max-width:455px) {
  .native-options {
    gap: 1px;
  }
  .native-options > .access {
    max-width: 48%;
  }
}
@container (max-width:395px) {
  .access span {
    display: none;
  }
  .native-options > .access {
    flex: none;
  }
}

.native-options > .button[aria-expanded='true'] {
  background: var(--composer-control);
  color: var(--text);
}
</style>
