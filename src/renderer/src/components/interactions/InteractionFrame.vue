<script setup lang="ts">
/**
 * Der vertrauenswürdige App-Rahmen einer Custom-Seite (agent-driven-interactions/04, bedienung.md, Q53): Kopf mit Titel,
 * Herkunft, Statuswort und Fassung, in der Mitte die Seite des Agenten als eigener Gast, im Fuß Antwortvorschau und
 * Aktionen. Was die Seite meldet, ist nur ein Entwurf; erst „Senden“ im Rahmen schickt ihn. Über der Fläche des Gastes
 * liegt nichts aus der App: Die native Ansicht des Gastes stünde darüber. Ein Kurztyp hat keinen Gast: Sein Baustein
 * (`QuickBlock`, Ticket 11, Q89) steht in derselben Fläche, mit Kopf, Fuß, Sperre, Rückweg und Prüfung (Ticket 17).
 */
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { OWN_ANSWER_MAX } from '../../../../shared/contract/interactions'
import { shownInFrame, type FrameItem } from '../../../../shared/interactions/frame'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { useGuestBounds } from '../../composables/use-guest-bounds'
import { useInteractionGuest } from '../../composables/use-interaction-guest'
import { appShortcut } from '../../app/shortcut'
import { hasDraft, previewOf, requestWordOf, technicalOf } from '../../interactions/frame-words'
import { quickLockedOf, surfaceLoadingOf, surfaceWordsOf } from '../../interactions/frame-surface'
import { titleOf } from '../../sessions/status'
import { useInteractionsStore } from '../../stores/interactions'
import { useSessionsStore } from '../../stores/sessions'
import LoadingNotice from '../ui/LoadingNotice.vue'
import InteractionGrants from './InteractionGrants.vue'
import InteractionFrameHead from './InteractionFrameHead.vue'
import InteractionFramePreview from './InteractionFramePreview.vue'
import InteractionRecheck from './InteractionRecheck.vue'
import QuickBlock from './QuickBlock.vue'

const props = defineProps<{ item: FrameItem; hidden?: boolean }>()
/** `later`: „Später“ klappt den Rahmen ein; die Frage bleibt offen und zählt weiter (bedienung.md). */
defineEmits<{ later: [] }>()

const t = useMessages()
const store = useInteractionsStore()
const sessions = useSessionsStore()
const frame = useTemplateRef<HTMLElement>('frame')
const head = useTemplateRef<InstanceType<typeof InteractionFrameHead>>('head')
const surfaceElement = useTemplateRef<HTMLElement>('surface')
const ownField = useTemplateRef<HTMLTextAreaElement>('ownField')
const ownButton = useTemplateRef<HTMLButtonElement>('ownButton')
const reopenButton = useTemplateRef<HTMLButtonElement>('reopenButton')

// Endet der Gast bei offenem Rahmen (Ticket 09), kommt ein entladener sichtbar von selbst zurück, mit Checkpoint.
const life = { ended: () => props.item.guestEnded, hidden: () => props.hidden }
const guest = useInteractionGuest(
  () => props.item.interactionId,
  () => props.item.version,
  life
)
const { tabId, local, covered, failure: guestFailure, open: openGuest } = guest
// Der Entwurf liegt im Store, übersteht einen Wechsel der Frage (Ticket 07); ein Text, auch leer, heißt schreiben.
const writing = computed(() => store.ownDrafts[props.item.interactionId] !== undefined)
const ownText = computed({
  get: () => store.ownDrafts[props.item.interactionId] ?? '',
  set: (text: string) => store.draftOwn(props.item.interactionId, text)
})
/** Ob die technischen Daten der Vorschau aufgeklappt sind. */
const showTechnical = ref(false)
let generation = 0

const session = computed(() => sessions.sessions?.find((row) => row.id === props.item.sessionId))
/** Der Adressat der Antwort: die Session mit ihrem Namen, ohne bekannte Session Claude (bedienung.md). */
const recipient = computed(() => t.value.interactions.recipient(session.value && titleOf(session.value)))
const busy = computed(() => store.isSending(props.item.interactionId))
const open = computed(() => props.item.state === 'pending')
const problem = computed(() => store.problems[props.item.interactionId])
/** Der Gast liegt in einem anderen Fenster: Dort öffnete jemand dieselbe Frage. */
const elsewhere = computed(() => problem.value === 'unauthorized' || props.item.shownHere === false)
const stoppable = computed(() => !open.value && Boolean(tabId.value) && !elsewhere.value)
const loading = computed(() => surfaceLoadingOf(props.item, local.value, tabId.value))
/** Die Hauptaktion mit der Beschriftung, die der Agent vorschlägt (Q54), sonst „Senden“. */
const mainLabel = computed(() => props.item.mainAction || t.value.interactions.send)
/** Die Folgeaktion, die der Gast vorschlägt, als Vorschau: Aktion und Felder. */
const request = computed(() => (open.value ? requestWordOf(props.item, t.value.interactions) : undefined))
/** Der eigene Text, solange er geschrieben wird; er ersetzt in der Vorschau die Auswahl. */
const own = computed(() => (writing.value && open.value ? ownText.value : undefined))
const preview = computed(() => previewOf(props.item, t.value.interactions, own.value))
const technical = computed(() => (open.value ? technicalOf(props.item, own.value) : undefined))
/** Strg+Enter bzw. Cmd+Enter für die Hauptaktion (bedienung.md), als Wort und für Vorleser. */
const mainKey = computed(() => t.value.interactions.mainKey[appShortcut.modifier === 'metaKey' ? 'mac' : 'other'])
const ariaKey = appShortcut.modifier === 'metaKey' ? 'Meta+Enter' : 'Control+Enter'
/** Gesperrt, solange eine Aktion läuft oder ein anderes Fenster die Frage zeigt; „Später“ und „Hier öffnen“ bleiben. */
const locked = computed(() => busy.value || elsewhere.value)
const canSend = computed(() => !locked.value && hasDraft(props.item))
const canSendOwn = computed(() => !locked.value && Boolean(ownText.value.trim()))
const surfaceWords = computed(() =>
  surfaceWordsOf(props.item, { elsewhere: elsewhere.value, failure: guestFailure.value?.message }, t.value.interactions)
)
const technicalShown = computed(() => showTechnical.value && Boolean(technical.value))
const writingOwn = computed(() => writing.value && open.value)
const stopHere = computed(() => Boolean(tabId.value) && !elsewhere.value)

useGuestBounds(
  surfaceElement,
  () => tabId.value || undefined,
  () => !props.hidden && !loading.value && !covered.value,
  () => ++generation,
  () => undefined,
  ({ tabId: _tab, ...bounds }) => api.interactions.reportBounds({ interactionId: props.item.interactionId, ...bounds })
)

watch(elsewhere, (lost) => lost && guest.lose())
// Ist der Gast weg und lag der Fokus auf einem Knopf, der jetzt gesperrt ist oder fehlt, geht er zu „Hier öffnen“.
watch(tabId, async (id) => {
  if (id !== false) return
  const active = document.activeElement
  if (!(active instanceof HTMLButtonElement) || !frame.value?.contains(active)) return
  await nextTick()
  if (active.disabled || !active.isConnected) reopenButton.value?.focus()
})
// Wieder hier offen (etwa nach einem Wechsel der Frage): Das alte „In anderem Fenster“ gilt nicht mehr.
watch(tabId, (id) => id && elsewhere.value && store.forget(props.item.interactionId))

/** Holt den Gast zurück in dieses Fenster; nach einer Dateifreigabe lädt er neu, mit seinem Checkpoint (Ticket 09). */
function reopen(restart = false): void {
  if (restart) store.stopGuest(props.item.interactionId)
  store.forget(props.item.interactionId)
  void openGuest()
}

// Setzt den Fokus nach einer Aktion, wenn er im Rahmen lag oder mit einem verschwundenen Knopf verloren ging: auf
// `preferred`, sonst „Eigene Antwort“, sonst die Überschrift.
async function settleFocus(preferred?: HTMLButtonElement | null): Promise<void> {
  await nextTick()
  const active = document.activeElement
  if (active && active !== document.body && !frame.value?.contains(active)) return
  const button = [preferred, ownButton.value].find((each) => each?.isConnected && !each.disabled)
  if (button) button.focus()
  else head.value?.focus()
}

async function act(action: 'send' | 'decline' | 'confirm', event: Event): Promise<void> {
  // `currentTarget` gilt nur, solange das Ereignis läuft.
  // Über das Kürzel ist der Abschnitt das Ziel; dann bleibt der Fokus auf dem Knopf, der ihn hatte.
  const target = event.currentTarget instanceof HTMLButtonElement ? event.currentTarget : document.activeElement
  const button = target instanceof HTMLButtonElement ? target : undefined
  await (action === 'confirm' ? store.confirm(props.item) : store.act(props.item, action))
  await settleFocus(button)
}

async function startOwn(): Promise<void> {
  store.draftOwn(props.item.interactionId, ownText.value)
  await nextTick()
  ownField.value?.focus()
}

function cancelOwn(): void {
  store.draftOwn(props.item.interactionId, undefined)
  void settleFocus()
}

async function sendOwn(): Promise<void> {
  const text = ownText.value.trim()
  if (!text || locked.value) return
  if (await store.act(props.item, 'own', text)) cancelOwn()
}

/** Strg/Cmd+Enter im Rahmen: beim Schreiben die eigene Antwort, sonst die Hauptaktion; nie während einer Komposition. */
function mainShortcut(event: KeyboardEvent): void {
  if (event.isComposing || event.repeat || !event[appShortcut.modifier] || !open.value) return
  event.preventDefault()
  if (writing.value) void sendOwn()
  else if (canSend.value) void act('send', event)
}
</script>

<template>
  <section ref="frame" class="frame" :aria-labelledby="`frame-${item.interactionId}`" @keydown.enter="mainShortcut">
    <InteractionFrameHead ref="head" :item="item" :session="session" />

    <div ref="surface" class="frame-surface" :class="{ local }" role="region" :aria-label="surfaceWords.label">
      <div v-if="loading" class="surface-notice">
        <LoadingNotice :label="t.interactions.pageLoading" />
      </div>
      <QuickBlock
        v-else-if="local && item.block"
        :item="item"
        :block="item.block"
        :locked="quickLockedOf(item, locked, open)"
      />
      <div v-else-if="tabId === false" class="surface-notice">
        <p class="notice">{{ surfaceWords.unavailable }}</p>
        <button ref="reopenButton" type="button" class="button" data-test="reopen" @click="reopen()">
          {{ surfaceWords.reopen }}
        </button>
      </div>
    </div>

    <footer class="frame-foot">
      <InteractionGrants v-if="open" :item="item" :locked="locked" :guest="tabId" @decided="reopen(true)" />
      <!-- `locked` umfasst `busy`. -->
      <InteractionRecheck :item="item" :disabled="locked" />
      <InteractionFramePreview
        :answered="item.state !== 'published'"
        :recipient="recipient"
        :preview="preview"
        :problem="problem"
        :request="request"
        :locked="locked"
        @confirm="act('confirm', $event)"
      />
      <pre
        v-if="technicalShown"
        :id="`technical-${item.interactionId}`"
        class="technical"
        :aria-label="t.interactions.technical"
        data-test="technical"
        >{{ technical }}</pre>

      <form v-if="writingOwn" class="own" @submit.prevent="sendOwn" @keydown.esc.prevent="cancelOwn">
        <label class="own-label" :for="`own-${item.interactionId}`">{{ t.interactions.own }}</label>
        <textarea
          :id="`own-${item.interactionId}`"
          ref="ownField"
          v-model="ownText"
          class="own-field"
          rows="2"
          :maxlength="OWN_ANSWER_MAX"
        />
        <div class="actions">
          <button type="button" class="button quiet" @click="cancelOwn">{{ t.interactions.cancel }}</button>
          <button
            type="button"
            class="button"
            :disabled="!technical"
            :aria-expanded="showTechnical"
            :aria-controls="`technical-${item.interactionId}`"
            @click="showTechnical = !showTechnical"
          >
            {{ t.interactions.showPreview }}
          </button>
          <button type="submit" class="button primary" :disabled="!canSendOwn" :aria-keyshortcuts="ariaKey">
            {{ t.interactions.sendOwn }} <kbd aria-hidden="true">{{ mainKey }}</kbd>
          </button>
        </div>
      </form>
      <div v-else-if="open" class="actions">
        <button
          v-if="stopHere"
          type="button"
          class="button quiet"
          data-test="stop-page"
          @click="store.stopGuest(item.interactionId)"
        >
          {{ t.interactions.stopPage }}
        </button>
        <button type="button" class="button quiet" @click="$emit('later')">{{ t.interactions.later }}</button>
        <button type="button" class="button quiet" :disabled="locked" @click="act('decline', $event)">
          {{ t.interactions.decline }}
        </button>
        <button ref="ownButton" type="button" class="button" :disabled="locked" @click="startOwn">
          {{ t.interactions.own }}
        </button>
        <button
          type="button"
          class="button"
          :disabled="!technical"
          :aria-expanded="showTechnical"
          :aria-controls="`technical-${item.interactionId}`"
          @click="showTechnical = !showTechnical"
        >
          {{ t.interactions.showPreview }}
        </button>
        <button
          type="button"
          class="button primary"
          :disabled="!canSend"
          :aria-keyshortcuts="ariaKey"
          data-test="send"
          @click="act('send', $event)"
        >
          <span data-test="main-label">{{ mainLabel }}</span> <kbd aria-hidden="true">{{ mainKey }}</kbd>
        </button>
      </div>
      <p v-else-if="shownInFrame(item)" class="notice">{{ t.interactions.sent }}</p>
      <!-- Eine hängende Seite endet auch nach Antwort oder Veröffentlichung (Ticket 09/2). -->
      <div v-if="stoppable" class="actions">
        <button type="button" class="button quiet" data-test="stop-page" @click="store.stopGuest(item.interactionId)">
          {{ t.interactions.stopPage }}
        </button>
      </div>
    </footer>
  </section>
</template>

<style scoped>
.frame {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 0;
  height: 100%;
}

/* Die Fläche des Gastes: Die native Ansicht liegt genau darüber. */
.frame-surface {
  flex: 1;
  /* Eine Größe, kein Abstand: genug Höhe für eine Seite, auch wenn die Seite „Entscheidungen“ wenig Platz lässt. */
  min-height: 240px;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
}

/* Ein Baustein steht in der Fläche selbst; sie rollt, wenn er höher ist. */
.frame-surface.local {
  padding: 12px;
  overflow: auto;
}

.frame-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 14px;
}

.technical {
  width: 100%;
  max-height: 160px;
  margin: 0;
  padding: 8px;
  overflow: auto;
  font-size: var(--text-s);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  background: var(--inset);
  border-radius: var(--radius-m);
}

/* Die Aktionen stehen rechts, auch wenn sie unter die Vorschau umbrechen. */
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-inline-start: auto;
}

.own {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
}

.own-field {
  width: 100%;
  box-sizing: border-box;
  resize: vertical;
}

/* Farbe und Umbruch aus `.page .notice` (styles/pages.css); in den Zeilen des Rahmens ohne Abstand darunter. */
.notice {
  margin: 0;
}

/* Solange kein Gast über der Fläche liegt: Laden oder der Weg zurück, mittig. */
.surface-notice {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 100%;
}
</style>
