<script setup lang="ts">
/**
 * Der Streifen unter dem Verlauf der Leseansicht, wo sonst das Eingabefeld steht (remote-control/04): dass man hier
 * nur liest, wo die Session läuft, und die Wege von hier aus: „Übernehmen“, „In neuem Chat fortsetzen“ und
 * „Fortsetzen“. Hauptknopf ist „Fortsetzen“, wo es das gibt, sonst der neue Chat.
 */
import { computed, defineAsyncComponent, ref } from 'vue'
import type { Session } from '../../../../shared/session'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { canTakeOver, readingPlace } from '../../sessions/reading'
import { resumeView } from '../../sessions/session-actions'
import { useNativeQuickStartStore } from '../../stores/native-quick-start'
import { useTerminalsStore } from '../../stores/terminals'
import AppIcon from '../ui/AppIcon.vue'
import ResumeButton from './ResumeButton.vue'

const props = defineProps<{ session: Session }>()
const SessionHandoverDialog = defineAsyncComponent(() => import('./SessionHandoverDialog.vue'))

const t = useMessages()
const place = computed(() => {
  const where = readingPlace(props.session)
  return where && t.value.files.reading.place[where]
})
const takesOver = computed(() => canTakeOver(props.session))
const copied = ref(false)
const terminals = useTerminalsStore()
const resumes = computed(() => resumeView(props.session, terminals.resuming).shown)
const quickStart = useNativeQuickStartStore()
/** Der Anbieter des neuen Chats; mit ihm ist der Dialog offen. */
const recipient = ref<string>()
const opening = ref(false)
const unavailable = ref(false)

/** Öffnet den Dialog, sobald der Empfänger feststeht: Er hängt an den Einstellungen, die ein anderes Fenster ändern kann. */
async function continueInChat(): Promise<void> {
  if (opening.value) return
  opening.value = true
  recipient.value = await quickStart.instanceFor(props.session).catch(() => undefined)
  unavailable.value = !recipient.value
  opening.value = false
}

/** Kopiert `/bg` fürs Terminal. Schreibt der Hauptprozess (architecture/15): „Kopiert“ erscheint nur, wenn er es meldet. */
async function takeOver(): Promise<void> {
  copied.value = (await api.clipboard.writeText('/bg')).ok
}
</script>

<template>
  <section class="dock" :aria-label="t.files.reading.readOnly">
    <AppIcon name="lock" />
    <p>
      <b>{{ t.files.reading.readOnly }}</b>
      <span v-if="unavailable" role="alert">{{ t.nativeContinuation.failures.unavailable }}</span>
      <span v-else-if="copied && takesOver" role="status"><code>/bg</code> {{ t.files.reading.copied }}</span>
      <span v-else-if="place" class="place">{{ place }}</span>
    </p>
    <div class="ways">
      <button v-if="takesOver" type="button" class="button" @click="takeOver">
        {{ t.environment.sessionHeader.takeOver }}
      </button>
      <button type="button" class="button" :class="{ primary: !resumes }" :disabled="opening" @click="continueInChat">
        {{ t.nativeContinuation.action }}
      </button>
      <ResumeButton class="primary" :session="session" />
    </div>
    <SessionHandoverDialog v-if="recipient" :session="session" :provider="recipient" @close="recipient = undefined" />
  </section>
</template>

<style scoped>
.dock {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 10px;
  padding: 10px var(--reading-inline);
  border-top: 1px solid var(--line);
  background: var(--sidebar);
  container-type: inline-size;
}

.dock :deep(.ui-icon) {
  flex: none;
  width: 16px;
  height: 16px;
}

/* Das Schloss füllt sein Feld nur halb: größer gezeichnet, im selben Platz. */
.dock > .ui-icon {
  width: 20px;
  height: 20px;
  margin: -2px;
}

.dock p {
  flex: 1 1 150px;
  min-width: 0;
  margin: 0;
  color: var(--muted);
  font-size: var(--text-m);
  line-height: 1.35;
}

.dock b {
  display: block;
  color: var(--text);
}

.dock code {
  color: var(--accent);
}

.ways {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

/* Schmal: Die Knöpfe stehen unter dem Text und füllen die Zeile. */
@container (max-width: 420px) {
  .ways {
    width: 100%;
  }

  .ways > :deep(.button) {
    flex: 1 0 auto;
  }
}
</style>
