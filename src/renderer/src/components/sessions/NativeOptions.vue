<script setup lang="ts">
import { computed, shallowRef, useId } from 'vue'
import { ShieldCheck } from '@lucide/vue'
import type { Draft } from '../../sessions/native-queue'
import type { NativeDraft } from '../../../../shared/contract/native'
import type { NativeCapabilities } from '../../../../shared/sessions/native-provider'
import type { NativeSnapshot } from '../../../../shared/sessions/native-session'
import { useNativeOptions, type OptionKind } from '../../composables/use-native-options'
import { useMessages } from '../../composables/use-i18n'
import { menuToggleKey } from '../../menus/menu-keyboard'
import NativeProviderMark from './NativeProviderMark.vue'
import NativeOptionMenu from './NativeOptionMenu.vue'
const props = defineProps<{ capabilities: NativeCapabilities; snapshot: NativeSnapshot; draft: Draft; busy: boolean }>()
const emit = defineEmits<{ opening: [] }>()
const options = defineModel<NativeDraft['options']>({ required: true })
const messages = useMessages()
const t = computed(() => messages.value.nativeOptions)
const { effortLabel, profileLabel, hasEffort, choose, menu } = useNativeOptions(props, options)
const modelName = computed(() => [options.value.model, effortLabel.value].filter(Boolean).join(' · '))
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
function select(kind: OptionKind, key: string) {
  choose(kind, key)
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
      :title="[snapshot.providerId, t.selection, modelName].join(' · ')"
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
      @dismiss="opened = undefined"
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
