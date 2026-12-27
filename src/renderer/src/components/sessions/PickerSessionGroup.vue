<script setup lang="ts">
/** Die Gruppe „Sessions“ im Popup: wählbare zuerst, gesperrte mit dem Grund statt der Herkunft. */
import { computed } from 'vue'
import type { Session } from '../../../../shared/session'
import { useMessages } from '../../composables/use-i18n'
import type { PickerSessionRow } from '../../sessions/session-picker'
import { originWord, sessionStatusWord, statusClass, titleOf } from '../../sessions/status'
import PickerCard from './PickerCard.vue'
import { providerLabel } from '../../sessions/session-identity'

defineProps<{ rows: readonly PickerSessionRow[]; pressed: string | undefined }>()
const emit = defineEmits<{ choose: [session: Session]; dragstart: [event: DragEvent, session: Session]; dragend: [] }>()

const t = useMessages()
const words = computed(() => t.value.environment.picker)
</script>

<template>
  <section class="choice-group" aria-labelledby="picker-sessions">
    <h2 id="picker-sessions">{{ t.sidebar.sessions }}</h2>
    <div class="choice-list">
      <PickerCard
        v-for="{ session, blocked, reason, title } in rows"
        :key="session.id"
        :class="statusClass(session.status)"
        :data-session="session.id"
        :disabled="blocked"
        :pressed="pressed === `session:${session.id}`"
        :title="title"
        @choose="emit('choose', session)"
        @dragstart="emit('dragstart', $event, session)"
        @dragend="emit('dragend')"
      >
        <span class="title">{{ titleOf(session) }}</span>
        <span class="facts">
          <span class="status-word">{{ sessionStatusWord(session.status) || t.providerSettings.unknown }}</span>
          <span>{{ providerLabel(session, t.providerSettings) }}</span>
          <span v-if="reason" class="reason">{{ words[reason] }}</span>
          <span v-else>{{ originWord(session) }}</span>
        </span>
      </PickerCard>
    </div>
  </section>
</template>

<style scoped src="./session-picker.css"></style>
