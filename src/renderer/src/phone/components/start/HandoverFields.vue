<script setup lang="ts">
/** Welche Teile einer Session der neue Chat bekommt (remote-control/11). Den Text dazu liest nur der Rechner. */
import type { HandoverParts } from '../../../../../shared/sessions/session-handover'
import { useMessages } from '../../../composables/use-i18n'

defineProps<{
  title: string
  disabled: boolean
}>()
const parts = defineModel<HandoverParts>({ required: true })
const messages = useMessages()
const names: readonly (keyof HandoverParts)[] = ['ask', 'latest', 'files']
</script>

<template>
  <fieldset :disabled="disabled">
    <legend>{{ messages.nativeContinuation.fromSession.parts }}</legend>
    <p class="source">{{ title }}</p>
    <label v-for="part in names" :key="part" class="check">
      <input type="checkbox" :checked="parts[part]" @change="parts = { ...parts, [part]: !parts[part] }" />{{
        messages.nativeContinuation.fromSession.part[part]
      }}
    </label>
  </fieldset>
</template>

<style scoped>
fieldset {
  min-width: 0;
  margin: 14px 0 0;
  padding: 0;
  border: 0;
}

legend {
  margin-bottom: 6px;
  padding: 0;
  font-weight: 600;
  font-size: var(--text-m);
}

.source {
  margin: 0;
  color: var(--muted);
  overflow-wrap: anywhere;
}

.check {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
}
</style>
