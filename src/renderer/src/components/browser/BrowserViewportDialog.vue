<script setup lang="ts">
/**
 * „Eigene Größe“ (design-studio/12, Clickdummy `custom-vp`): Breite und Höhe in
 * CSS-Pixeln. Eine Größe außerhalb von 320–1920 × 320–1440 bleibt im Feld stehen,
 * darunter die Grenzen als Grund.
 */
import { ref } from 'vue'
import type { ViewportSize } from '../../../../shared/browser'
import { readCustomViewport } from '../../browser/viewport'
import { useMessages } from '../../composables/use-i18n'
import { useBrowserTabsStore } from '../../stores/browser-tabs'
import ModalDialog from '../ui/ModalDialog.vue'
import BrowserDialogHeading from './BrowserDialogHeading.vue'
import '../studio/studio-dialog.css'

const props = defineProps<{ initial: ViewportSize }>()
const emit = defineEmits<{ close: [] }>()
const t = useMessages()
const store = useBrowserTabsStore()

const width = ref(String(props.initial.width))
const height = ref(String(props.initial.height))
const invalid = ref(false)

function submit(): void {
  const viewport = readCustomViewport(width.value, height.value)
  if (viewport === 'out-of-range') {
    invalid.value = true
    return
  }
  store.setViewport(viewport)
  emit('close')
}
</script>

<template>
  <ModalDialog
    class="modal-dialog form-dialog studio-dialog browser-viewport"
    aria-labelledby="browser-viewport-title"
    @close="emit('close')"
  >
    <BrowserDialogHeading
      title-id="browser-viewport-title"
      :title="t.browser.viewport.dialog.title"
      @close="emit('close')"
    >
      <span class="unit">{{ t.browser.viewport.dialog.unit }}</span>
    </BrowserDialogHeading>
    <form @submit.prevent="submit">
      <div class="fields pair">
        <label class="field">
          <span class="caption">{{ t.browser.viewport.dialog.width }}</span>
          <input
            v-model="width"
            name="width"
            type="text"
            inputmode="numeric"
            autocomplete="off"
            :aria-invalid="invalid"
            autofocus
            @input="invalid = false"
          />
        </label>
        <label class="field">
          <span class="caption">{{ t.browser.viewport.dialog.height }}</span>
          <input
            v-model="height"
            name="height"
            type="text"
            inputmode="numeric"
            autocomplete="off"
            :aria-invalid="invalid"
            @input="invalid = false"
          />
        </label>
      </div>
      <p v-if="invalid" class="failure" role="alert">{{ t.browser.viewport.dialog.outOfRange }}</p>
      <div class="actions">
        <button type="button" class="button quiet" @click="emit('close')">
          {{ t.browser.viewport.dialog.cancel }} <kbd>Esc</kbd>
        </button>
        <button type="submit" class="button primary">{{ t.browser.viewport.dialog.apply }} <kbd>Enter</kbd></button>
      </div>
    </form>
  </ModalDialog>
</template>

<style scoped>
.unit {
  color: var(--muted);
  font-size: var(--text-s);
}

.pair {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
</style>
