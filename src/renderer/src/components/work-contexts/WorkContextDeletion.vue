<script setup lang="ts">
/**
 * Bestätigung des endgültigen Löschens (M15, Ticket 72; Clickdummy Weg 10): Name, Umfang und
 * Folgen vor der Bestätigung. Abbrechen ändert nichts; „Stattdessen archivieren“ bleibt die
 * reversible Wahl, solange der Stand nicht schon archiviert ist.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkContextDeletionStore } from '../../stores/work-context-deletion'
import { useWorkContextLifecycleStore } from '../../stores/work-context-lifecycle'
import type { DeletionScope } from '../../../../shared/work-contexts/deletion'
import type { WorkContext } from '../../../../shared/work-contexts/model'
import ModalDialog from '../ui/ModalDialog.vue'

const props = defineProps<{ context: WorkContext; busy: boolean }>()
const emit = defineEmits<{ confirm: []; close: [] }>()

const t = useMessages()
const words = computed(() => t.value.workContextDeletion)
const deletion = useWorkContextDeletionStore()
const lifecycle = useWorkContextLifecycleStore()

/** Immer genannt, was das Ticket verlangt; der Rest nur, wenn es etwas gibt. */
const ALWAYS = ['revisions', 'milestones', 'suggestions', 'links'] as const
const WHEN_ANY = ['conflicts', 'drafts', 'grants', 'sessions', 'derivations', 'dependents'] as const
type Counted = (typeof ALWAYS)[number] | (typeof WHEN_ANY)[number]

const counts = computed(() => {
  const scope: DeletionScope | undefined = deletion.scope?.value
  if (!scope) return []
  const keys: Counted[] = [...ALWAYS, ...WHEN_ANY.filter((key) => scope[key] > 0)]
  return keys.map((key) => words.value.counts[key](scope[key]))
})
/** Exportierte Dateien, die liegen bleiben (67); entfernt werden sie nur in einem eigenen Schritt. */
const files = computed(() => deletion.scope?.value.files ?? [])

async function archive() {
  emit('close')
  await lifecycle.setState(props.context.id, 'archive')
}
</script>

<template>
  <ModalDialog
    class="modal-dialog work-context-deletion"
    :busy="busy"
    return-focus
    aria-labelledby="work-context-deletion-title"
    @close="emit('close')"
  >
    <div class="body">
      <h1 id="work-context-deletion-title">{{ words.title }}</h1>
      <h2>{{ context.title }}</h2>
      <p>{{ counts.join(' · ') }}</p>
      <p>{{ words.consequence }}</p>
      <template v-if="files.length">
        <p>{{ words.files(files.length) }}</p>
        <ul class="files">
          <li v-for="file in files" :key="file">{{ file }}</li>
        </ul>
      </template>
      <p v-if="deletion.changed" role="status">{{ words.changed }}</p>
    </div>
    <div class="actions">
      <button v-if="context.state !== 'archived'" type="button" class="button" :disabled="busy" @click="archive">
        {{ words.archiveInstead }}
      </button>
      <button type="button" class="button" :disabled="busy" @click="emit('close')">{{ words.cancel }}</button>
      <button type="button" class="button danger" :disabled="busy || !deletion.scope" @click="emit('confirm')">
        {{ words.confirm }}
      </button>
    </div>
  </ModalDialog>
</template>

<style scoped>
.work-context-deletion {
  width: min(480px, calc(100vw - 24px));
}

.body {
  display: grid;
  gap: 8px;
  padding: 16px 16px 0;
}

h1,
h2,
p {
  margin: 0;
}

.files {
  margin: 0;
  padding-left: 18px;
  font-family: var(--mono);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}

h1 {
  font-size: var(--text-l);
}

h2 {
  font-size: var(--text-base);
  overflow-wrap: anywhere;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  justify-content: end;
  padding: 12px 16px;
}
</style>
