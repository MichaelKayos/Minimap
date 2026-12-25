<script setup lang="ts">
/**
 * „Bezeichnung ändern“ neben „Für das Team speichern“ (kosten/09): wie dieser Rechner in der Momentaufnahme
 * fürs Team heißt, auch im Dateinamen. Vorgegeben ist der Hostname; gespeichert gilt die Bezeichnung für das
 * nächste Speichern fürs Team, das dann die alte Datei dieses Rechners ersetzt.
 */
import { computed, onMounted, ref, useTemplateRef } from 'vue'
import { cleanMachineLabel, MACHINE_MAX } from '../../../../shared/costs/team-snapshot'
import { useMessages } from '../../composables/use-i18n'
import { useCostsStore } from '../../stores/costs'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'

const { title, field: caption } = defineProps<{
  /** Außerhalb der Kosten (workflows/90) heißt der Dialog anders und kommt ohne Einleitung aus. */
  title?: string | undefined
  field?: string | undefined
}>()
const emit = defineEmits<{ close: [] }>()
const t = useMessages()
const store = useCostsStore()
const label = ref(store.machineLabel ?? '')
const pending = ref(false)
const failure = ref<'invalid' | 'io' | 'unknown'>()
const field = useTemplateRef('field')
const possible = computed(() => !pending.value && cleanMachineLabel(label.value) !== undefined)

onMounted(() => field.value?.select())

async function submit(): Promise<void> {
  if (!possible.value) return
  pending.value = true
  const result = await store.renameMachine(label.value)
  pending.value = false
  if (result === 'saved') emit('close')
  else failure.value = result
}
</script>

<template>
  <ModalDialog
    class="modal-dialog form-dialog cost-machine-dialog"
    aria-labelledby="cost-machine-title"
    :aria-describedby="title ? undefined : 'cost-machine-intro'"
    return-focus
    :busy="pending"
    @close="emit('close')"
  >
    <header class="dialog-heading">
      <div>
        <h1 id="cost-machine-title">{{ title ?? t.costs.machine.title }}</h1>
        <p v-if="!title" id="cost-machine-intro" class="subtitle">{{ t.costs.machine.intro }}</p>
      </div>
      <button
        type="button"
        class="button quiet close"
        :aria-label="t.sessionDialogs.closeDialog"
        @click="emit('close')"
      >
        <AppIcon name="close" />
      </button>
    </header>
    <form @submit.prevent="submit">
      <div class="fields">
        <label class="field">
          <span class="caption">{{ caption ?? t.costs.machine.field }}</span>
          <input
            ref="field"
            v-model="label"
            type="text"
            data-cost-machine-field
            :maxlength="MACHINE_MAX"
            autocomplete="off"
            spellcheck="false"
            autofocus
          />
        </label>
        <p v-if="failure" class="message" role="alert">{{ t.costs.machine.failed[failure] }}</p>
      </div>
      <div class="actions">
        <button type="button" class="button quiet" @click="emit('close')">
          {{ t.sessionDialogs.cancel }} <kbd>Esc</kbd>
        </button>
        <button type="submit" class="button primary confirm" :disabled="!possible">
          {{ t.costs.machine.save }} <kbd>Enter</kbd>
        </button>
      </div>
    </form>
  </ModalDialog>
</template>

<style scoped>
.cost-machine-dialog {
  width: min(470px, calc(100vw - 24px));
}

.fields {
  padding: 14px 16px;
}

input {
  width: 100%;
}
</style>
