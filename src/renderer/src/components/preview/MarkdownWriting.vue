<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { acceleratorOf, ariaKeys, keyLabel } from '../../../../shared/command-keys'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { shortcuts, type FormatAction } from '../../preview/markdown-format'
import type { WritingOptions } from '../../preview/markdown-writing'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'

const options = defineModel<WritingOptions>({ required: true })
const emit = defineEmits<{ format: [action: FormatAction] }>()
const toolbar = ref(false)
const open = ref(false)
const id = useId()
const t = useMessages()
const labels = computed(() => t.value.files.writing)
function keys(action: FormatAction) {
  const spec = shortcuts[action]
  return spec ? acceleratorOf(spec, api.host.id) : ''
}
</script>
<template>
  <label><input v-model="toolbar" name="toolbar" type="checkbox" />{{ labels.toolbar }}</label>
  <button
    type="button"
    class="icon-button writing-options"
    :aria-label="labels.options"
    :title="labels.options"
    aria-haspopup="dialog"
    @click="open = true"
  >
    <AppIcon name="settings" />
  </button>
  <div v-if="toolbar" class="format-actions" role="group" :aria-label="labels.toolbar">
    <button
      v-for="(label, action) in labels.actions"
      :key="action"
      type="button"
      class="button quiet"
      :data-format="action"
      :aria-keyshortcuts="keys(action) ? ariaKeys(keys(action)) : undefined"
      :title="keys(action) ? label + ' · ' + keyLabel(keys(action)) : label"
      @mousedown.prevent
      @click="emit('format', action)"
    >
      {{ label }}
    </button>
  </div>
  <ModalDialog v-if="open" class="modal-dialog writing-dialog" :aria-labelledby="id" return-focus @close="open = false">
    <header class="dialog-heading"><h1 :id="id">{{ labels.options }}</h1></header>
    <div class="helpers">
      <label v-for="(label, key) in labels.helpers" :key="key">
        <input
          type="checkbox"
          :name="key"
          :checked="options[key]"
          @change="options = { ...options, [key]: !options[key] }"
        />
        {{ label }}
      </label>
    </div>
    <div class="actions">
      <button type="button" class="button primary" @click="open = false">{{ labels.done }}</button>
    </div>
  </ModalDialog>
</template>
<style scoped>
.format-actions {
  display: flex;
  align-items: center;
  gap: 2px;
  flex: 1 0 100%;
  min-width: 0;
  overflow-x: auto;
  padding: 4px;
  box-sizing: border-box;
}
.format-actions .button {
  flex: none;
  min-height: 28px;
  padding: 4px 7px;
  font-size: var(--text-m);
}
.writing-dialog {
  width: min(390px, calc(100vw - 32px));
  font-size: var(--text-base);
}
.helpers {
  display: grid;
  gap: 10px;
  padding: 16px;
}
label {
  display: flex;
  align-items: center;
  gap: 5px;
}
</style>
