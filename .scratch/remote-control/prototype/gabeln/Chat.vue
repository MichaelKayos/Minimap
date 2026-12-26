<script setup lang="ts">
/**
 * Ein Chat in seinem Baum. Der Verlauf ist durchgehend: erst, was der Vorgänger bis zur Abzweigung enthielt, dann das
 * eigene. Wo etwas abzweigte, steht der Zweig als Zeile im Gespräch.
 */
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'
import { Merge, Network, Split } from '@lucide/vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import ChatMessage from '@src/renderer/src/phone/components/chat/ChatMessage.vue'
import ContextMeter from '@src/renderer/src/phone/components/sessions/ContextMeter.vue'
import CopyAnswer from '@src/renderer/src/phone/components/chat/CopyAnswer.vue'
import DraftSwitch from '@src/renderer/src/phone/components/sessions/DraftSwitch.vue'
import DraftView from '@src/renderer/src/phone/components/sessions/DraftView.vue'
import RequestCard from '@src/renderer/src/phone/components/chat/RequestCard.vue'
import ViewHeader from '@src/renderer/src/phone/components/frame/ScreenHeader.vue'
import PhoneComposer from '@src/renderer/src/phone/components/composer/PhoneComposer.vue'
import { sessionStatusWord, statusClass } from '@src/renderer/src/sessions/status'
import type { Gespraeche } from './baum'
import Eingabe from './Eingabe.vue'

const props = defineProps<{ id: string; bestand: Gespraeche; ab?: number | undefined; entwurf: boolean }>()
const emit = defineEmits<{ back: []; open: [id: string]; map: [] }>()
const chat = computed(() => props.bestand.von(props.id))
const verlauf = computed(() => props.bestand.verlauf(props.id))
const geerbt = computed(() => verlauf.value.filter((zeile) => zeile.geerbt).length)
const anzahl = computed(() => props.bestand.baum(props.id).length - 1)
const vorgaenger = computed(() => chat.value.aus.map((id) => props.bestand.von(id)))
/** Zweige stehen nach der Nachricht, ab der sie anders weitergehen. */
const zweigeNach = (stelle: number) => props.bestand.zweige(props.id).filter(({ nach }) => nach === stelle)
/** Die Antwort, ab der die nächste Nachricht abzweigt, statt am Ende. */
const stelle = ref(props.ab)
const auszug = computed(() =>
  stelle.value === undefined ? '' : verlauf.value[stelle.value - 1]!.nachricht.text.replaceAll('**', '').split('\n')[0]!
)
const zeigtEntwurf = ref(props.entwurf)
const wahl = ref('')
const antwort = ref('')
const antwortet = computed(() => [wahl.value, antwort.value.trim()].filter(Boolean).join('\n\n'))
const rolle = useTemplateRef('rolle')
async function ansEnde(): Promise<void> {
  await nextTick()
  if (rolle.value) rolle.value.scrollTop = rolle.value.scrollHeight
}
onMounted(() => {
  if (props.ab === undefined) void ansEnde()
})
watch(() => [chat.value.eigene.length, chat.value.status], ansEnde)
function zweigeAb(text: string): void {
  emit('open', props.bestand.zweigeAb(props.id, text, stelle.value))
}
function beantworte(): void {
  props.bestand.beantworte(props.id, antwortet.value)
  wahl.value = antwort.value = ''
}
</script>

<template>
  <article>
    <ViewHeader :title="chat.titel" long @back="$emit('back')">
      <span class="status-label" :class="statusClass(chat.status)" role="status"
        ><span class="status-dot" /><span class="status-word">{{ sessionStatusWord(chat.status) }}</span></span
      >
      <template #end>
        <button type="button" class="button karte" :aria-label="`Mindmap, ${anzahl} Zweige`" @click="$emit('map')">
          <Network :size="18" aria-hidden="true" />{{ anzahl || '' }}
        </button>
        <ContextMeter
          :context="{ used: 46000, limit: 200000, fraction: 0.23, current: true, level: 0 }"
          :open="false"
        />
      </template>
    </ViewHeader>
    <DraftSwitch v-if="chat.entwurf" v-model="zeigtEntwurf" />
    <DraftView v-if="chat.entwurf && zeigtEntwurf" :draft="chat.entwurf" />
    <div v-else ref="rolle" class="scroll chat">
      <section v-if="vorgaenger.length > 1" class="quellen">
        <button v-for="zweig in vorgaenger" :key="zweig.id" type="button" @click="$emit('open', zweig.id)">
          <span class="name">{{ zweig.titel }}</span>
        </button>
        <Merge :size="18" class="muendung" aria-hidden="true" />
      </section>
      <template v-for="({ nachricht }, at) in verlauf" :key="at">
        <button
          v-if="at === geerbt && geerbt"
          type="button"
          class="herkunft"
          :aria-label="`Abgezweigt aus ${vorgaenger[0]!.titel}`"
          @click="$emit('open', chat.aus[0]!)"
        >
          <Split :size="16" aria-hidden="true" /><span class="truncate">aus „{{ vorgaenger[0]!.titel }}“</span>
        </button>
        <ChatMessage :text="nachricht.text" :author="nachricht.own ? undefined : 'Claude'" />
        <div v-if="!nachricht.own" class="mehr">
          <CopyAnswer :text="nachricht.text" />
          <button type="button" class="button quiet ab" :aria-pressed="stelle === at + 1" @click="stelle = at + 1">
            <Split :size="16" aria-hidden="true" />Abzweigen
          </button>
        </div>
        <ul v-if="zweigeNach(at + 1).length" class="zweige" aria-label="Zweige">
          <li v-for="zweig in zweigeNach(at + 1)" :key="zweig.id">
            <button type="button" @click="$emit('open', zweig.id)">
              <span class="name">{{ zweig.titel }}</span>
              <span class="status-label" :class="statusClass(zweig.status)"
                ><span class="status-dot" /><span class="status-word">{{ sessionStatusWord(zweig.status) }}</span></span
              >
            </button>
          </li>
        </ul>
      </template>
      <RequestCard
        v-if="chat.frage"
        v-model="wahl"
        :request="{ kind: 'question', subject: chat.frage.text, choices: chat.frage.wahl }"
      />
      <p v-if="chat.status === 'running'" class="arbeitet status-running">
        <span class="status-dot" /><span class="status-word">Arbeitet</span>
      </p>
    </div>
    <div v-if="chat.entwurf && !chat.entwurf.open.length" class="bar">
      <span v-if="chat.pr">Draft-PR #{{ chat.pr.nummer }}</span>
      <template v-else>
        <span>{{ chat.entwurf.tickets.length }} Tickets</span>
        <button
          type="button"
          class="button primary"
          @click="((chat.pr = { nummer: 412, fertig: 0, tickets: chat.entwurf!.tickets.length }), $emit('map'))"
        >
          Draft-PR anlegen
        </button>
      </template>
    </div>
    <div v-if="chat.frage && !zeigtEntwurf" class="dock">
      <PhoneComposer
        v-model="antwort"
        label="Eigene Antwort"
        placeholder="Eigene Antwort"
        action="Antworten"
        labelled
        :ready="!!antwortet"
        @send="beantworte"
      />
    </div>
    <Eingabe
      v-else
      :hinweis="stelle === undefined ? 'Nachricht' : 'Gedanke'"
      :laeuft="chat.status === 'running'"
      :nur="stelle !== undefined"
      @senden="bestand.sende(id, $event)"
      @abzweigen="zweigeAb"
    >
      <template v-if="stelle !== undefined" #ab>
        <span class="chip"
          ><Split :size="16" aria-hidden="true" /><span class="truncate">ab „{{ auszug }}“</span
          ><button type="button" class="icon-button" aria-label="Doch am Ende weiter" @click="stelle = undefined">
            <AppIcon name="close" /></button
        ></span>
      </template>
    </Eingabe>
  </article>
</template>

<style scoped>
.karte {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  padding-inline: 12px;
}

.mehr {
  display: flex;
  gap: 4px;
  align-items: center;
  margin-top: 4px;
}

.mehr :deep(.copy),
.ab {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  margin: 0 0 -14px;
  padding: 0 8px;
  font-size: var(--text-s);
}

.mehr :deep(.copy) {
  margin-left: -8px;
}

.ab[aria-pressed='true'] {
  color: var(--accent);
}

/* Die Zweige hängen an einem Bogen, der aus dem Gespräch herausläuft: dieselbe Linie wie in der Mindmap. */
.zweige {
  display: grid;
  gap: 8px;
  margin: 18px 0 0;
  padding: 0 0 0 26px;
  list-style: none;
}

.zweige li {
  position: relative;
}

.zweige li::before {
  position: absolute;
  top: -10px;
  left: -18px;
  width: 18px;
  height: calc(50% + 10px);
  box-sizing: border-box;
  border: solid var(--line-strong);
  border-width: 0 0 1.5px 1.5px;
  border-end-start-radius: 14px;
  content: '';
}

.zweige li + li::before {
  top: calc(-50% - 8px);
  height: calc(100% + 8px);
}

:is(.zweige, .quellen) button {
  display: flex;
  gap: 12px;
  align-items: center;
  width: 100%;
  min-height: 44px;
  padding: 8px 12px;
  color: inherit;
  font-size: var(--text-m);
  text-align: left;
  background: transparent;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-l);
  cursor: pointer;
}

.quellen {
  display: grid;
  gap: 8px;
}

.muendung {
  justify-self: center;
  margin-top: 4px;
  color: var(--muted);
}

.name {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}

.herkunft {
  display: flex;
  gap: 8px;
  align-items: center;
  width: 100%;
  min-height: 44px;
  margin-top: 20px;
  padding: 0;
  color: var(--muted);
  font-size: var(--text-m);
  background: transparent;
  border: 0;
  cursor: pointer;
}

.herkunft::before,
.herkunft::after {
  flex: 1 0 12px;
  height: 1px;
  background: var(--line-strong);
  content: '';
}

.arbeitet {
  display: flex;
  gap: 8px;
  align-items: center;
  margin: 20px 0 0;
  font-size: var(--text-m);
}

.chip {
  display: flex;
  flex: 1;
  gap: 8px;
  align-items: center;
  min-width: 0;
  padding-left: 10px;
  color: var(--accent);
  font-size: var(--text-m);
}

.chip .truncate {
  flex: 1;
}
</style>
