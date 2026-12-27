<script setup lang="ts">
/** Der Name beim ersten Speichern. Danach schreibt „Speichern“ in dieselbe Datei. */
import { computed, onMounted, ref, useTemplateRef } from 'vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import ModalDialog from '@src/renderer/src/components/ui/ModalDialog.vue'
import { useTexts } from './texte'

const props = defineProps<{ suggestion: string }>()
const emit = defineEmits<{ save: [name: string]; close: [] }>()

const t = useTexts()
const name = ref(props.suggestion)
const field = useTemplateRef('field')
const possible = computed(() => name.value.trim() !== '' && !/[\\/:*?"<>|]/.test(name.value))

onMounted(() => field.value?.select())

function submit(): void {
  if (possible.value) emit('save', name.value.trim())
}
</script>

<template>
  <ModalDialog
    class="modal-dialog form-dialog whiteboard-save"
    aria-labelledby="whiteboard-save-title"
    return-focus
    @close="emit('close')"
  >
    <header class="dialog-heading">
      <h1 id="whiteboard-save-title">{{ t.saveTitle }}</h1>
      <button type="button" class="button quiet close" :aria-label="t.cancel" @click="emit('close')">
        <AppIcon name="close" />
      </button>
    </header>
    <form @submit.prevent="submit">
      <div class="fields">
        <label class="field">
          <span class="caption">{{ t.name }}</span>
          <input ref="field" v-model="name" type="text" maxlength="80" autocomplete="off" spellcheck="false" autofocus />
        </label>
      </div>
      <div class="actions">
        <button type="button" class="button quiet" @click="emit('close')">{{ t.cancel }} <kbd>Esc</kbd></button>
        <button type="submit" class="button primary" :disabled="!possible">{{ t.save }} <kbd>Enter</kbd></button>
      </div>
    </form>
  </ModalDialog>
</template>

<style scoped>
.whiteboard-save {
  width: min(430px, calc(100vw - 24px));
}

.fields {
  padding: 14px 16px;
}

input {
  width: 100%;
}
</style>
