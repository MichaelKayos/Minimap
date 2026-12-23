<script setup lang="ts">
import { Check } from '@lucide/vue'
import type { OptionGroup, OptionItem } from '../../sessions/native-options'
import FullConfirmation from './FullConfirmation.vue'

/** Eine Gruppe im Optionsmenü: Titel, Einträge und die Bestätigung in der Zeile der wartenden Wahl (cli-aufrufe/40). */
defineProps<{ group: OptionGroup }>()
const emit = defineEmits<{ select: [item: OptionItem]; confirm: []; cancel: [] }>()
</script>
<template>
  <div role="group" :aria-label="group.title">
    <strong><slot />{{ group.title }}</strong>
    <template v-for="item in group.items" :key="item.key">
      <button
        :data-option="item.key"
        type="button"
        class="button quiet"
        role="menuitemradio"
        tabindex="-1"
        :aria-checked="group.selected === item.key"
        :aria-disabled="group.locked || !!item.disabled"
        @click="emit('select', item)"
      >
        <span>{{ item.label }}<small v-if="item.detail">{{ item.detail }}</small></span>
        <Check v-if="group.selected === item.key" aria-hidden="true" />
      </button>
      <FullConfirmation
        v-if="group.pending === item.key"
        :label="item.label"
        item
        @confirm="emit('confirm')"
        @cancel="emit('cancel')"
      />
    </template>
  </div>
</template>
<style scoped>
strong,
small {
  display: block;
  color: var(--composer-label);
  font-size: var(--text-s);
  font-weight: 400;
  line-height: 1.45;
}
strong {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 4px 9px 6px;
}
.button.quiet {
  display: flex;
  width: 100%;
  min-height: 32px;
  justify-content: space-between;
  white-space: normal;
  overflow-wrap: anywhere;
  text-align: left;
  padding: 6px 8px;
  color: var(--text);
  line-height: 1.4;
  outline-offset: -2px;
}
.button[aria-checked='true'] {
  background: var(--selected);
}
.button[aria-disabled='false']:hover {
  background: var(--hover);
}
small {
  margin-top: 2px;
}
.button svg {
  flex: none;
  width: 16px;
  height: 16px;
}
</style>
