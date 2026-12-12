<script setup lang="ts">
import { computed, ref } from 'vue'
import type { PaneId } from '../../../../shared/pane'
import type { CapacityChoice, CapacityRequest } from '../../frame/fixed-layout'
import type { Content } from '../../frame/layout'
import { useMessages } from '../../composables/use-i18n'
import { titleOf } from '../../sessions/status'
import { useSessionsStore } from '../../stores/sessions'
import { useShellsStore } from '../../stores/shells'
import ModalDialog from '../ui/ModalDialog.vue'
import WorkspaceMiniature from '../frame/WorkspaceMiniature.vue'

const props = defineProps<{ request: CapacityRequest }>()
const emit = defineEmits<{ answer: [choice?: CapacityChoice] }>()
const t = useMessages()
const sessions = useSessionsStore()
const shells = useShellsStore()
const mode = ref<CapacityChoice['mode'] | undefined>(props.request.replacements.length ? 'replace' : undefined)
const pane = ref<PaneId>()
const words = computed(() => t.value.environment.capacity)
const choice = computed<CapacityChoice | undefined>(() => {
  if (mode.value === 'expand') return { mode: 'expand' }
  if (mode.value === 'replace' && pane.value) return { mode: 'replace', pane: pane.value }
  return undefined
})

function title(content: Content): string {
  if (content.kind === 'file') return content.path
  if (content.kind === 'shell') return shells.titleOf(content.shell)
  if (content.kind === 'ticketCopy' || content.kind === 'worktreeFile') return content.path
  const session = sessions.sessions?.find(({ id }) => id === content.id)
  return session ? titleOf(session) : content.id
}
</script>

<template>
  <ModalDialog
    v-slot="{ close, answer }"
    once
    required
    return-focus
    class="modal-dialog question-dialog workspace-capacity"
    aria-labelledby="workspace-capacity-title"
    @close="emit('answer')"
  >
    <header class="dialog-heading">
      <h1 id="workspace-capacity-title">{{ request.occupied === request.total ? words.full : words.scarce }}</h1>
    </header>
    <div class="detail">
      <p class="capacity-summary">
        <WorkspaceMiniature :layout="request.layout" contents />
        {{ words.occupied(request.occupied, request.total) }}
      </p>
      <p>{{ request.label }}</p>
      <fieldset class="choices">
        <label v-if="request.replacements.length">
          <input v-model="mode" type="radio" value="replace" name="capacity" />
          <span>{{ words.replace }}<small>{{ words.keep }}</small></span>
        </label>
        <label>
          <input v-model="mode" type="radio" value="expand" name="capacity" />
          <span>{{ words.add(request.additional) }}<small>{{ words.expand }}</small></span>
        </label>
      </fieldset>
      <label v-if="mode === 'replace'" class="field">
        {{ words.field }}
        <select v-model="pane" autofocus>
          <option :value="undefined" disabled>{{ words.choose }}</option>
          <option v-for="candidate in request.replacements" :key="candidate.pane" :value="candidate.pane">
            {{ words.namedField(candidate.index, title(candidate.content)) }}
          </option>
        </select>
      </label>
    </div>
    <div class="actions">
      <button type="button" class="button quiet" :autofocus="!request.replacements.length" @click="close">
        {{ t.sessionDialogs.cancel }}
      </button>
      <button type="button" class="button primary" :disabled="!choice" @click="answer(() => emit('answer', choice))">
        {{ mode === 'expand' ? words.add(request.additional) : words.replace }}
      </button>
    </div>
  </ModalDialog>
</template>

<style scoped>
.workspace-capacity {
  width: min(460px, calc(100vw - 24px));
}

.choices {
  display: grid;
  gap: 8px;
  padding: 8px;
  border: 0;
  margin: 0;
}

.capacity-summary {
  display: flex;
  gap: 8px;
  align-items: center;
}

.choices label {
  display: flex;
  gap: 8px;
  align-items: start;
}

.choices small {
  display: block;
  color: var(--muted);
}

.field {
  display: grid;
  gap: 4px;
  margin-top: 8px;
}
</style>
