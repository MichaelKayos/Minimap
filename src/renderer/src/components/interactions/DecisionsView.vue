<script setup lang="ts">
/**
 * Die Seite „Entscheidungen“ im Hauptbereich (agent-driven-interactions/04, 07): links die Liste mit Suche,
 * Filtern und dem Zugang zu den Komponenten, daneben der App-Rahmen der gewählten Frage oder die Testseite
 * „Komponenten“. Gewählte Frage, Filter und Entwurf stehen im Store und überdauern den Wechsel zwischen Liste,
 * Testseite und anderen Ansichten. Auf schmalen Flächen steht die Liste über der Frage.
 *
 * Der Fokusmodus (Ticket 09, Q57) blendet die Liste aus; Zurück, Kopf, Versand und Rechte im Rahmen bleiben.
 * Der Rahmen bleibt dabei derselbe, sein Gast lebt weiter und bekommt nur eine neue Fläche. Escape beendet ihn,
 * wenn nichts im Rahmen die Taste schon nahm.
 */
import { computed, onMounted, onUnmounted, watch } from 'vue'
import { appShortcut as shortcut } from '../../app/shortcut'
import { useMessages } from '../../composables/use-i18n'
import { byUrgency } from '../../interactions/frame-words'
import { useInteractionsStore } from '../../stores/interactions'
import { useSessionsStore } from '../../stores/sessions'
import { useOpenSession } from '../../composables/use-sidebar-actions'
import AppIcon from '../ui/AppIcon.vue'
import DecisionsComponents from './DecisionsComponents.vue'
import DecisionsList from './DecisionsList.vue'
import InteractionFeedback from './InteractionFeedback.vue'
import InteractionFrame from './InteractionFrame.vue'

/** `hidden`: Die Seite steht unter einem Vollbild; die native Ansicht des Gastes muss dann weg. */
const props = defineProps<{ hidden?: boolean }>()
const emit = defineEmits<{ back: [] }>()

const t = useMessages()
const store = useInteractionsStore()

/**
 * Die gezeigte Frage: die gewählte, sonst die dringendste. Sie bleibt gezeigt, auch wenn sie nach dem Senden in
 * der Reihenfolge nach hinten rückt.
 */
const current = computed(
  () => store.items.find((item) => item.interactionId === store.chosen) ?? [...store.items].sort(byUrgency)[0]
)
// Die gezeigte Frage gilt als gewählt; so bleibt sie, auch wenn sie in der Reihenfolge nach hinten rückt.
watch(current, (item) => item && (store.chosen = item.interactionId), { immediate: true })

/** Aus dem nativen Chat geöffnet (native-agent-sessions/47): zurück in dieselbe Session, an die auslösende Karte. */
const sessions = useSessionsStore()
const openSession = useOpenSession()
const origin = computed(() => {
  const target = store.returnTo
  return target && sessions.sessions?.find((one) => one.id === target.sessionId)
})
// Ein Rücksprung gilt nur für diesen Besuch: Wer anders hinausgeht, kommt nicht später an die alte Karte zurück.
onMounted(() => (store.returning = undefined))
onUnmounted(() => (store.returnTo = undefined))
function back(): void {
  const target = store.returnTo
  const session = origin.value
  store.returnTo = undefined
  if (!target || !session) return emit('back')
  store.returning = target.interactionId
  openSession(session)
}
function leaveFocus(event: KeyboardEvent): void {
  if (!store.focused || event.defaultPrevented) return
  event.preventDefault()
  store.focused = false
}
</script>

<template>
  <div class="page decisions" :class="{ focused: store.focused }" @keydown.esc="leaveFocus">
    <header>
      <button
        type="button"
        class="button quiet back back-link"
        :title="
          origin
            ? t.interactions.chat.backToSession
            : shortcut.titled(t.sessionDialogs.lists.backToGrid, 'go-backToGrid')
        "
        @click="back"
      >
        <AppIcon name="back" /> {{ origin ? t.interactions.chat.backToSession : t.sessionDialogs.lists.grid }}
      </button>
      <div class="title-row">
        <h1 class="page-title" tabindex="-1">{{ t.interactions.heading }}</h1>
        <button
          v-if="current && !store.components"
          type="button"
          class="button quiet"
          :aria-pressed="store.focused"
          data-test="focus-mode"
          @click="store.focused = !store.focused"
        >
          {{ store.focused ? t.interactions.focusModeEnd : t.interactions.focusMode }}
        </button>
      </div>
    </header>
    <div class="body">
      <DecisionsList
        v-show="!store.focused || store.components"
        class="list"
        :current="store.components ? undefined : current?.interactionId"
      />
      <div class="detail">
        <DecisionsComponents v-if="store.components" />
        <InteractionFrame
          v-else-if="current"
          :key="current.interactionId"
          class="framed"
          :item="current"
          :hidden="props.hidden"
          @later="back"
        />
        <!-- Markierungen, Live-Übertragung und Kommunikationsleiste (Ticket 18), unter dem Rahmen. -->
        <InteractionFeedback
          v-if="current && !store.components"
          :key="`feedback-${current.interactionId}`"
          :item="current"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.decisions {
  container-type: inline-size;
}

/* Die Zeile füllt die Höhe der Seite: Der Rahmen gibt sie an die Fläche des Gastes weiter, die Liste rollt selbst. */
.decisions > .body {
  display: grid;
  grid-template-columns: minmax(200px, 260px) minmax(0, 1fr);
  grid-template-rows: minmax(0, 1fr);
  gap: 16px;
}

/* Fokusmodus: nur der Rahmen, über die ganze Breite. */
.decisions.focused > .body {
  grid-template-columns: minmax(0, 1fr);
}

.list,
.detail {
  min-width: 0;
  min-height: 0;
}

/*
 * Ein Scrollbereich für Rahmen und Rückmeldung, untereinander: Der Rahmen nimmt die Höhe, die die Rückmeldung übrig
 * lässt, aber nie weniger als Kopf, Fläche und Fuß. Nichts schrumpft unter seinen Inhalt, also läuft der Fuß des
 * Rahmens nie unter die Rückmeldung (die nähme „Senden“ den Klick); reicht die Höhe nicht, rollt `.detail`.
 */
/* `position: relative`: Bezug für `.visually-hidden` darin; sonst rollen sie nicht mit und verlängern die Seite. */
.detail {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow-y: auto;
}

.detail > .framed {
  flex: 1 0 auto;
  height: auto;
  min-height: auto;
}

.detail > .feedback {
  flex: none;
}

/* Schmal: die Liste über der Frage, begrenzt, damit der Rahmen sichtbar bleibt. */
@container (max-width: 640px) {
  .decisions > .body {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr);
  }

  .list {
    max-height: 40vh;
  }
}

/* Im Fokusmodus auch schmal nur der Rahmen, über die ganze Höhe. */
@container (max-width: 640px) {
  .decisions.focused > .body {
    grid-template-rows: minmax(0, 1fr);
  }
}
</style>
