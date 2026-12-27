<script setup lang="ts">
/**
 * „Dev-URL hinzufügen“ (Q7, design-studio/08): Name und Adresse. Gespeichert
 * wird nur eine Loopback-Herkunft plus Route; eine andere Adresse bleibt im
 * Feld stehen, darunter der Grund als Wort.
 */
import { computed, ref } from 'vue'
import type { DevUrlReason } from '../../../../shared/studio/source'
import { useMessages } from '../../composables/use-i18n'
import { useStudioStore } from '../../stores/studio'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'
import './studio-dialog.css'

const emit = defineEmits<{ close: [] }>()
const t = useMessages()
const studio = useStudioStore()

const name = ref('')
const address = ref('')
const reason = ref<DevUrlReason>()
const pending = ref(false)
const possible = computed(() => !pending.value && !!name.value.trim() && !!address.value.trim())

async function submit(): Promise<void> {
  if (!possible.value) return
  pending.value = true
  reason.value = await studio.saveDevUrl(name.value, address.value)
  pending.value = false
}

function cancel(): void {
  if (!pending.value) emit('close')
}
</script>

<template>
  <ModalDialog
    class="modal-dialog form-dialog studio-dialog studio-dev-url"
    aria-labelledby="studio-dev-url-title"
    :busy="pending"
    @close="cancel"
  >
    <header class="dialog-heading">
      <h1 id="studio-dev-url-title">{{ t.studio.devUrl.title }}</h1>
      <button type="button" class="button quiet close" :aria-label="t.sessionDialogs.closeDialog" @click="cancel">
        <AppIcon name="close" />
      </button>
    </header>
    <form @submit.prevent="submit">
      <div class="fields">
        <label class="field">
          <span class="caption">{{ t.studio.devUrl.name }}</span>
          <input v-model="name" type="text" autocomplete="off" spellcheck="false" maxlength="120" autofocus />
        </label>
        <label class="field">
          <span class="caption">{{ t.studio.devUrl.address }}</span>
          <input
            v-model="address"
            class="mono"
            type="text"
            autocomplete="off"
            spellcheck="false"
            placeholder="http://localhost:5173/"
            :aria-invalid="!!reason"
            :aria-describedby="reason ? 'studio-dev-url-reason' : undefined"
            @input="reason = undefined"
          />
        </label>
        <p v-if="reason" id="studio-dev-url-reason" class="failure" role="alert">
          {{ t.studio.devUrl.reasons[reason] }}
        </p>
      </div>
      <div class="actions">
        <button type="button" class="button quiet" :disabled="pending" @click="cancel">
          {{ t.studio.devUrl.cancel }} <kbd>Esc</kbd>
        </button>
        <button type="submit" class="button primary" :disabled="!possible">
          {{ t.studio.devUrl.save }} <kbd>Enter</kbd>
        </button>
      </div>
    </form>
  </ModalDialog>
</template>

<style scoped>
.mono {
  font-family: var(--mono);
}
</style>
