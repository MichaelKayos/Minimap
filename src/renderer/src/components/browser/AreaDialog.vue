<script setup lang="ts">
/**
 * „Bereich eingeben“ (design-studio/14, Clickdummy C04): x, y, Breite und Höhe in
 * CSS-Pixeln des Viewports. Die Vorschau folgt den Feldern; ein Bereich unter
 * 8 × 8, außerhalb der Seite oder ohne ganze Zahlen bleibt stehen, darunter der Grund.
 */
import { computed, onScopeDispose, ref, watch } from 'vue'
import { readAreaFields } from '../../../../shared/browser-marking'
import { useMessages } from '../../composables/use-i18n'
import { useBrowserMarkingStore } from '../../stores/browser-marking'
import ModalDialog from '../ui/ModalDialog.vue'
import BrowserDialogHeading from './BrowserDialogHeading.vue'
import '../studio/studio-dialog.css'

const emit = defineEmits<{ close: [] }>()
const t = useMessages()
const marking = useBrowserMarkingStore()

const start = marking.area ?? { x: 0, y: 0, width: 200, height: 120 }
const fields = ref({
  x: String(start.x),
  y: String(start.y),
  width: String(start.width),
  height: String(start.height)
})
const shown = ref(false)
const read = computed(() => (marking.page ? readAreaFields(fields.value, marking.page.viewport) : ('outside' as const)))
const problem = computed(() => (typeof read.value === 'string' ? read.value : undefined))

watch(read, (area) => marking.preview(typeof area === 'string' ? undefined : area), { immediate: true })
onScopeDispose(() => marking.preview(undefined))

function submit(): void {
  shown.value = true
  if (typeof read.value === 'string') return
  marking.setArea(read.value)
  emit('close')
}

const names = ['x', 'y', 'width', 'height'] as const
</script>

<template>
  <ModalDialog
    class="modal-dialog form-dialog studio-dialog area-dialog"
    aria-labelledby="area-dialog-title"
    @close="emit('close')"
  >
    <BrowserDialogHeading
      title-id="area-dialog-title"
      :title="t.browser.marking.areaDialog.title"
      @close="emit('close')"
    >
      <span class="unit">{{ t.browser.marking.areaDialog.unit }}</span>
    </BrowserDialogHeading>
    <form @submit.prevent="submit">
      <div class="fields quad">
        <label v-for="(name, index) in names" :key="name" class="field">
          <span class="caption">{{ t.browser.marking.areaDialog[name] }}</span>
          <input
            v-model="fields[name]"
            :name="name"
            type="text"
            inputmode="numeric"
            autocomplete="off"
            :aria-invalid="shown && problem !== undefined"
            :autofocus="index === 0"
          />
        </label>
      </div>
      <p v-if="shown && problem" class="failure" role="alert">{{ t.browser.marking.areaDialog[problem] }}</p>
      <div class="actions">
        <button type="button" class="button quiet" @click="emit('close')">
          {{ t.browser.marking.areaDialog.cancel }} <kbd>Esc</kbd>
        </button>
        <button type="submit" class="button primary">{{ t.browser.marking.areaDialog.apply }} <kbd>Enter</kbd></button>
      </div>
    </form>
  </ModalDialog>
</template>

<style scoped>
.quad {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}
</style>
