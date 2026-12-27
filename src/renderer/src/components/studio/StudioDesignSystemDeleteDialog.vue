<script setup lang="ts">
/**
 * „Designsystem löschen“ (design-systems/12, D15, D34, wie im Clickdummy):
 * Ordner und Session mit Statuswort; mit verknüpften Prototypen „n Prototypen
 * umhängen auf“ mit dem Standard vorbelegt („Keins“ möglich) und die Liste der
 * betroffenen. Der Fokus steht in der Auswahl, ohne Prototypen auf
 * „Abbrechen“. Gelöscht wird im Store; ein Grund steht als Wort im Dialog.
 * Die Session bleibt, nur ihre Zuordnung fällt weg.
 */
import { computed, ref } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { statusClass } from '../../sessions/status'
import { useSessionsStore } from '../../stores/sessions'
import { useStudioStore } from '../../stores/studio'
import { useStudioDesignSystemsStore, type DeleteFailure } from '../../stores/studio-design-systems'
import { deletePlan, deleteTarget } from '../../studio/design-system-delete'
import { designSystemRows } from '../../studio/design-system-rows'
import ModalDialog from '../ui/ModalDialog.vue'
import StudioDialogHeading from './StudioDialogHeading.vue'
import './studio-dialog.css'

const props = defineProps<{ id: string }>()
const emit = defineEmits<{ close: [] }>()
const t = useMessages()
const store = useStudioDesignSystemsStore()
const studio = useStudioStore()
const sessions = useSessionsStore()
const words = computed(() => t.value.studio.designSystems)

const rows = computed(() => designSystemRows(store.snapshot, studio.prototypes, sessions.sessions ?? []))
const row = computed(() => rows.value.find(({ id }) => id === props.id))
const folder = computed(() => store.systems.find(({ id }) => id === props.id)?.folder)
const others = computed(() => rows.value.filter(({ id }) => id !== props.id))
const affected = computed(() => deletePlan(studio.prototypes, props.id).affected)
/** Die Wahl im Dialog; bis zur ersten Änderung die Vorbelegung (Standard). */
const picked = ref<string | null>()
const target = computed({
  get: () => (picked.value === undefined ? deleteTarget(others.value, store.defaultId, props.id) : picked.value),
  set: (value: string | null) => (picked.value = value)
})
const failure = ref<DeleteFailure>()
const pending = ref(false)
const reason = computed(() => {
  const reasons: Partial<Record<string, string>> = words.value.deleteDialog.reasons
  return failure.value && (reasons[failure.value] ?? words.value.deleteDialog.reasons.other)
})

async function submit(): Promise<void> {
  if (pending.value || !row.value) return
  pending.value = true
  failure.value = await store.remove(props.id, affected.value.length ? target.value : null)
  pending.value = false
}

function cancel(): void {
  if (!pending.value) emit('close')
}
</script>

<template>
  <ModalDialog
    class="modal-dialog form-dialog studio-dialog studio-design-system-delete"
    aria-labelledby="studio-design-system-delete-title"
    :busy="pending"
    @close="cancel"
  >
    <StudioDialogHeading title-id="studio-design-system-delete-title" :title="words.deleteDialog.title" @close="cancel">
      <p class="subtitle" data-delete-name>{{ row?.name ?? id }}</p>
    </StudioDialogHeading>
    <form data-delete-form @submit.prevent="submit">
      <div class="fields">
        <dl class="facts">
          <dt>{{ words.deleteDialog.folder }}</dt>
          <dd class="mono" data-delete-folder>
            {{ folder }}/
            <span v-if="row?.linkedFile" class="linked-file">→ {{ row.linkedFile }}</span>
          </dd>
          <dt>{{ words.deleteDialog.session }}</dt>
          <dd :class="statusClass(row?.status)" data-delete-session>
            <span v-if="row?.hasSession" class="status-label">
              <span class="status-dot" aria-hidden="true"></span>{{ row.session }} · {{ row.statusWord }}
            </span>
            <span v-else>{{ t.studio.noSession }}</span>
          </dd>
        </dl>
        <template v-if="affected.length">
          <label class="field">
            <span class="caption">{{ words.deleteDialog.move(affected.length) }}</span>
            <select v-model="target" autofocus data-delete-target>
              <option v-for="other in others" :key="other.id" :value="other.id">
                {{ other.name }}{{ other.isDefault ? words.idea.defaultSuffix : '' }}
              </option>
              <option :value="null">{{ words.deleteDialog.none }}</option>
            </select>
          </label>
          <ul class="affected" :aria-label="words.deleteDialog.affected" data-delete-affected>
            <li v-for="entry in affected" :key="entry.prototype">{{ entry.name }}</li>
          </ul>
        </template>
        <p v-if="reason" class="failure" role="alert">{{ reason }}</p>
      </div>
      <div class="actions">
        <button
          type="button"
          class="button quiet"
          :disabled="pending"
          :autofocus="!affected.length"
          data-delete-cancel
          @click="cancel"
        >
          {{ words.cancel }} <kbd>Esc</kbd>
        </button>
        <button type="submit" class="button danger" :disabled="pending || !row" data-delete-submit>
          {{ words.deleteDialog.submit }}
        </button>
      </div>
    </form>
  </ModalDialog>
</template>

<style scoped>
.facts {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 6px 12px;
  margin: 0;
}

.facts dt {
  color: var(--muted);
  font-size: var(--text-s);
}

.facts dd {
  min-width: 0;
  margin: 0;
  overflow-wrap: anywhere;
}

.mono {
  font-family: var(--mono);
  font-size: var(--text-s);
}

.linked-file {
  display: block;
  color: var(--muted);
}

.affected {
  max-height: 160px;
  margin: 0;
  padding-left: 18px;
  overflow: auto;
  color: var(--muted);
}
</style>
