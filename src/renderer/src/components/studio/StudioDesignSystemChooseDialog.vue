<script setup lang="ts">
/**
 * „Designsystem wählen“ an einem Prototyp (design-systems/09, D11, D28, wie im
 * Clickdummy): die Designsysteme, Standard zuerst und dann nach Namen, dazu
 * „Keins“. Das aktuelle ist vorgewählt und als „aktuell“ markiert; „Wählen“
 * geht erst nach einer Änderung. Der Prototyp steht danach auf
 * „Designsystem geändert“, bis ein „Übernehmen“ zurückkommt.
 */
import { computed, ref } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useSessionsStore } from '../../stores/sessions'
import { useStudioStore } from '../../stores/studio'
import { useStudioDesignSystemApplyStore } from '../../stores/studio-design-system-apply'
import { useStudioDesignSystemsStore } from '../../stores/studio-design-systems'
import { designSystemRows } from '../../studio/design-system-rows'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'
import './studio-dialog.css'

const props = defineProps<{ prototype: string }>()
const emit = defineEmits<{ close: [] }>()
const t = useMessages()
const apply = useStudioDesignSystemApplyStore()
const studio = useStudioStore()
const designSystems = useStudioDesignSystemsStore()
const sessions = useSessionsStore()
const words = computed(() => t.value.studio.designSystems)

const entry = computed(() => {
  const found = studio.prototypes.find(({ id }) => id === props.prototype)
  return found?.kind === 'editable' ? found : undefined
})
const current = computed(() => entry.value?.designSystem?.id ?? null)
const systems = computed(() => designSystemRows(designSystems.snapshot, studio.prototypes, sessions.sessions ?? []))
/** Die Wahl im Dialog; bis zur ersten Änderung das aktuelle Designsystem. */
const picked = ref<string | null>()
const target = computed({
  get: () => (picked.value === undefined ? current.value : picked.value),
  set: (value: string | null) => (picked.value = value)
})
const problem = computed(() => (apply.problem ? words.value.apply.reasons[apply.problem] : undefined))
const possible = computed(() => !!entry.value && target.value !== current.value && !apply.pending)

async function submit(): Promise<void> {
  if (!possible.value) return
  if (await apply.choose(props.prototype, target.value)) emit('close')
}

function cancel(): void {
  if (!apply.pending) emit('close')
}
</script>

<template>
  <ModalDialog
    class="modal-dialog form-dialog studio-dialog studio-design-system-choose"
    aria-labelledby="studio-design-system-choose-title"
    :busy="apply.pending"
    @close="cancel"
  >
    <header class="dialog-heading">
      <div class="heading-text">
        <h1 id="studio-design-system-choose-title">{{ words.apply.chooseDialog.title }}</h1>
        <p class="subtitle" data-prototype-name>{{ entry?.name ?? prototype }}</p>
      </div>
      <button
        type="button"
        class="button quiet close"
        data-choose-close
        :aria-label="t.sessionDialogs.closeDialog"
        @click="cancel"
      >
        <AppIcon name="close" />
      </button>
    </header>
    <form data-choose-form @submit.prevent="submit">
      <div class="fields">
        <fieldset class="group">
          <legend class="visually-hidden">{{ words.apply.chooseDialog.title }}</legend>
          <label v-for="system in systems" :key="system.id" class="choice" data-choice :data-id="system.id">
            <input v-model="target" type="radio" :value="system.id" :autofocus="target === system.id" />
            <span class="choice-name">{{ system.name }}</span>
            <small v-if="system.isDefault">{{ words.isDefault }}</small>
            <small v-if="current === system.id" data-current>{{ words.apply.chooseDialog.current }}</small>
          </label>
          <label class="choice" data-choice data-id="none">
            <input v-model="target" type="radio" :value="null" :autofocus="target === null" />
            <span class="choice-name">{{ words.apply.none }}</span>
            <small v-if="current === null" data-current>{{ words.apply.chooseDialog.current }}</small>
          </label>
        </fieldset>
        <p v-if="problem" class="failure" role="alert">{{ problem }}</p>
      </div>
      <div class="actions">
        <button type="button" class="button quiet" :disabled="apply.pending" @click="cancel">
          {{ words.cancel }} <kbd>Esc</kbd>
        </button>
        <button type="submit" class="button primary" :disabled="!possible" data-choose-submit>
          {{ words.apply.chooseDialog.submit }} <kbd>Enter</kbd>
        </button>
      </div>
    </form>
  </ModalDialog>
</template>

<style scoped>
.group {
  display: grid;
  gap: 6px;
  max-height: 320px;
  margin: 0;
  padding: 0;
  overflow: auto;
  border: 0;
}

.choice {
  display: flex;
  gap: 8px;
  align-items: center;
  min-width: 0;
}

.choice-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.choice small {
  flex: none;
  color: var(--muted);
}
</style>
