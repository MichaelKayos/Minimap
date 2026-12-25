<script setup lang="ts">
/** Die Leseansicht im Feld, neu oder zum Vergleich wie heute; ein fortgesetzter Chat öffnet sich daneben. */
import { computed, ref, watch } from 'vue'
import { useClickdummy } from '@clickdummy/kit'
import ReadingView from '@src/renderer/src/components/sessions/ReadingView.vue'
import ReadingRow from '@src/renderer/src/components/sessions/ReadingRow.vue'
import SessionHeader from '@src/renderer/src/components/sessions/SessionHeader.vue'
import { sid } from '@tests/fakes/session-id'
import type { Session } from '@src/shared/session'
import { readings } from './daten'
import LeseansichtNeu from './LeseansichtNeu.vue'

const { state, isOn, record } = useClickdummy()
const session = computed(() => readings[state.value]!)
const today = isOn('heute')
/** Der neue Chat steht nur angedeutet da: In der App ist es ein nativer Chat. */
const chat = ref<{ session: Session; prompt: string }>()
watch(state, () => (chat.value = undefined))
function start(prompt: string, options: Record<string, unknown>): void {
  record({ channel: 'native.start', payload: { from: session.value.title, prompt, ...options } })
  chat.value = {
    prompt,
    session: { ...session.value, id: sid('lesen-neu'), kind: 'native', status: 'running', location: 'app', title: prompt.slice(0, 80) }
  }
}
function resume(): void {
  record({ channel: 'sessions.resume', payload: { session: session.value.title } })
}
</script>

<template>
  <div class="room">
    <ReadingView v-if="today" :key="session.id" class="pane" :session-id="session.id" :sessions="[session]" />
    <LeseansichtNeu v-else :key="session.id" class="pane" :session="session" @start="start" @resume="resume" />
    <section v-if="chat" class="pane chat">
      <SessionHeader :session-id="chat.session.id" :sessions="[chat.session]" />
      <div class="message">
        <ReadingRow
          :row="{ kind: 'message', entry: { kind: 'message', role: 'user', text: chat.prompt }, key: 0 }"
          :rendered="new Map()"
        />
      </div>
    </section>
  </div>
</template>

<style scoped>
.room {
  display: flex;
  height: 100dvh;
}

.pane {
  flex: 1;
  min-width: 0;
}

.chat {
  border-left: 1px solid var(--line);
}

.message {
  --reading-gutter: 40px;
  padding: 8px 16px;
}
</style>
