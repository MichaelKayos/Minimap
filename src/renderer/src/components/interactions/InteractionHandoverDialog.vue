<script setup lang="ts">
/**
 * Die Übergabe einer Frage an einen Agenten der Inbox (agent-driven-interactions/21, Q29): Empfänger wählen, die
 * Vorschau mit Ziel, Fassung, Rechten, endenden Freigaben und offenen Zustellungen lesen, dann übergeben oder
 * abbrechen. Offene Zustellungen gehen nur mit ausdrücklicher Mitnahme mit. Ergebnis und Problem stehen als Wort da.
 */
import { computed, onMounted, ref } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import { useMessages } from '../../composables/use-i18n'
import { useInteractionHandover } from '../../composables/use-interaction-handover'
import AppIcon from '../ui/AppIcon.vue'
import LoadingNotice from '../ui/LoadingNotice.vue'
import ModalDialog from '../ui/ModalDialog.vue'
import InteractionHandoverPreview from './InteractionHandoverPreview.vue'

const props = defineProps<{ item: FrameItem }>()
const emit = defineEmits<{ close: [] }>()

const t = useMessages()
const words = computed(() => t.value.interactions.handover)
const handover = useInteractionHandover(() => props.item)
const { recipients, preview, carry, busy, problem, done } = handover
const agent = ref('')
const blocked = computed(() => busy.value || !preview.value || (preview.value.carry && !carry.value))

function cancel(): void {
  agent.value = ''
  handover.cancel()
}

onMounted(() => void handover.load())
</script>

<template>
  <ModalDialog class="modal-dialog handover-dialog" :aria-label="words.title" return-focus @close="emit('close')">
    <header class="handover-head">
      <h2>{{ words.title }}</h2>
      <button type="button" class="button quiet square" :aria-label="words.cancel" @click="emit('close')">
        <AppIcon name="close" />
      </button>
    </header>
    <p v-if="done" class="status" role="status" data-test="handover-done">
      {{ done.notice === 'sent' ? words.done(done.name) : words.noticeFailed }}
    </p>
    <p v-if="problem" class="problem" role="alert" data-test="handover-problem">{{ words.failed[problem] }}</p>
    <LoadingNotice v-if="!recipients" :label="words.loading" />
    <p v-else-if="recipients.length === 0 && !done" class="status" role="status" data-test="handover-none">
      {{ words.noRecipients }}
    </p>
    <template v-else-if="!done">
      <label class="field">
        <span>{{ words.recipient }}</span>
        <select v-model="agent" data-test="handover-recipient" @change="handover.choose(agent)">
          <option value="" disabled></option>
          <option v-for="one in recipients" :key="one.agent" :value="one.agent">
            {{ words.recipientName(one.name, one.agent) }}
          </option>
        </select>
      </label>
      <template v-if="preview">
        <InteractionHandoverPreview :preview="preview" />
        <label v-if="preview.carry" class="check">
          <input v-model="carry" type="checkbox" data-test="handover-carry" />
          {{ words.carry }}
        </label>
        <div class="handover-actions">
          <button type="button" class="button quiet" data-test="handover-cancel" @click="cancel">
            {{ words.cancel }}
          </button>
          <button
            type="button"
            class="button primary"
            :disabled="blocked"
            data-test="handover-confirm"
            @click="handover.confirm()"
          >
            {{ words.confirm }}
          </button>
        </div>
      </template>
    </template>
  </ModalDialog>
</template>

<style scoped>
.handover-dialog {
  display: grid;
  gap: 12px;
  width: min(560px, calc(100vw - 48px));
}

.handover-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.handover-head h2 {
  margin: 0;
  font-size: var(--text-l);
}

.field {
  display: grid;
  gap: 4px;
}

.check {
  display: flex;
  align-items: center;
  gap: 6px;
}

.handover-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
