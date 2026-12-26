<script setup lang="ts">
/** Eine Idee im Gespräch: der Verlauf mit einer Frage nach der anderen, daneben der Entwurf, der mit jeder Antwort wächst. */
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import PhoneComposer from '@src/renderer/src/phone/components/composer/PhoneComposer.vue'
import ReadingRow from '@src/renderer/src/components/sessions/ReadingRow.vue'
import { useReadingHistory } from '@src/renderer/src/composables/use-reading-history'
import { groupHistory } from '@src/renderer/src/sessions/reading'
import { statusClass } from '@src/renderer/src/sessions/status'
import { sessionIdSchema } from '@src/shared/brands'
import * as v from 'valibot'
import type { Idea } from './ideen'
import Entwurf from './Entwurf.vue'
import Frage from './Frage.vue'
import Kopf from './Kopf.vue'
import Meldung from './Meldung.vue'
import { useRemote } from './steuerung'

const props = defineProps<{ idea: Idea }>()
const { route, go, prs, answer, tell, publish, handOver, handBack, ideaStatus, stopThinking } = useRemote()
const { offline, rights, drafts, texte } = useRemote()
const showsDraft = computed(() => !!route.value.draft)
const show = (draft: boolean): void => go({ tab: 'idea', idea: props.idea.id, ...(draft && { draft }) })
const scroller = useTemplateRef<HTMLElement>('scroller')
const box = ref<HTMLElement>()
watch(scroller, (element) => (box.value = element ?? undefined))
const { history, rendered } = useReadingHistory(
  { id: () => v.parse(sessionIdSchema, props.idea.id), activity: () => props.idea.version },
  box,
  { history: () => Promise.resolve([...props.idea.history]) }
)
const rows = computed(() => groupHistory(history.value ?? []))
const question = computed(() => (props.idea.thinking ? undefined : props.idea.open[0]))
const state = computed(() => ideaStatus(props.idea))
const pr = computed(() => prs.find((item) => item.number === props.idea.pr))

/** Gewählte Antwort und eigener Text gehen zusammen: „Nummer und Kunde“, dazu eine Ergänzung. */
const choice = ref('')
const text = computed({
  get: () => drafts[props.idea.id] ?? '',
  set: (value) => (drafts[props.idea.id] = value)
})
const message = computed(() => [question.value && choice.value, text.value.trim()].filter(Boolean).join('\n\n'))
const ready = computed(() => !offline && !props.idea.thinking && !!message.value)
function submit(): void {
  const say = message.value
  text.value = ''
  choice.value = ''
  if (question.value) answer(props.idea, say)
  else tell(props.idea, say)
  if (showsDraft.value) show(false)
}

const card = useTemplateRef<{ $el: HTMLElement }>('card')
/** Eine neue Frage liest man von oben; ohne Frage das Ende des Verlaufs. */
function showLatest(): void {
  const view = scroller.value
  if (!view) return
  const element = card.value?.$el
  if (element) view.scrollTop += element.getBoundingClientRect().top - view.getBoundingClientRect().top - 12
  else view.scrollTop = view.scrollHeight
}
watch([question, rendered, showsDraft], async () => {
  await nextTick()
  // Der Verlauf hält beim Nachladen erst seine alte Stelle.
  for (const wait of [0, 60, 250]) setTimeout(showLatest, wait)
}, { immediate: true, flush: 'post' })

const canPublish = computed(() => !props.idea.pr)
const canHandOver = computed(() => !!pr.value && !pr.value.autopilot && !props.idea.open.length && !props.idea.thinking)
const blocked = computed(() => offline || props.idea.thinking)
</script>

<template>
  <article>
    <Kopf :title="idea.title" @back="go({ tab: 'idea' })">
      <span class="status-label" :class="statusClass(state.status)" role="status"
        ><span class="status-dot" /><span class="status-word">{{ state.word }}</span
        ><span v-if="question" class="visually-hidden">: {{ question.subject }}</span></span
      >
      <span>{{ idea.project }}</span>
      <template v-if="pr" #end>
        <button
          type="button"
          class="button quiet"
          :aria-label="`${texte.pr} #${pr.number}`"
          @click="go({ tab: 'prs', pr: pr.number, prTab: 'overview' })"
        >
          #{{ pr.number }}
        </button>
      </template>
    </Kopf>
    <div class="switch" role="group" :aria-label="texte.idea.view">
      <button type="button" :aria-pressed="!showsDraft" @click="show(false)">{{ texte.idea.talk }}</button>
      <button type="button" :aria-pressed="showsDraft" @click="show(true)">{{ texte.idea.draft }}</button>
    </div>

    <div v-if="!showsDraft" ref="scroller" class="scroll chat own" tabindex="0" :aria-label="texte.history">
      <ReadingRow v-for="row in rows" :key="row.key" :row="row" :rendered="rendered" assistant="Claude" />
      <Frage v-if="question" ref="card" v-model="choice" :question="question" :heading="texte.idea.left(idea.open.length)" />
      <button v-else-if="!idea.thinking && idea.tickets.length" type="button" class="button ready" @click="show(true)">
        {{ texte.idea.show }}
      </button>
    </div>
    <Entwurf v-else :idea="idea" :pr="pr" />

    <Meldung v-if="idea.failed" :text="texte.failed[idea.failed]" @retry="publish(idea)" />
    <Meldung v-else-if="pr?.failed" :text="texte.failed.handOver" @retry="handOver(pr.number)" />
    <div class="dock">
      <div v-if="showsDraft" class="next">
        <template v-if="!rights.start && (canPublish || canHandOver)">
          <span>{{ texte.noRight }}</span>
          <button type="button" class="button" @click="go({ tab: 'device' })">{{ texte.toDevice }}</button>
        </template>
        <template v-else-if="canPublish && !idea.failed">
          <span>{{ idea.repository }} · {{ idea.isPublic ? texte.idea.public : texte.idea.private }}</span>
          <button type="button" class="button primary" :disabled="blocked" @click="publish(idea)">
            {{ texte.idea.publish }}
          </button>
        </template>
        <template v-else-if="canHandOver && !pr?.failed">
          <span>{{ texte.count.tickets(idea.tickets.length) }}</span>
          <button type="button" class="button primary" :disabled="blocked" @click="handOver(pr!.number)">
            {{ texte.autopilot.give }}
          </button>
        </template>
        <template v-else-if="pr?.autopilot === 'queued'">
          <span>{{ texte.autopilot.queued }}</span>
          <button type="button" class="button" :disabled="blocked" @click="handBack(pr.number)">
            {{ texte.autopilot.takeBack }}
          </button>
        </template>
        <span v-else-if="idea.open.length">{{ texte.idea.unanswered(idea.open.length) }}</span>
      </div>
      <PhoneComposer
        v-model="text"
        :label="question ? texte.idea.own : texte.message"
        :placeholder="question ? texte.idea.own : texte.message"
        :action="question ? texte.idea.answer : undefined"
        :ready="ready"
        :interruptible="idea.thinking"
        @send="submit"
        @interrupt="stopThinking(idea)"
      />
    </div>
  </article>
</template>

<style scoped>
.ready {
  margin-top: 12px;
}

.next {
  display: flex;
  flex: 1 1 100%;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-left: 4px;
  color: var(--muted);
  font-size: var(--text-m);
  overflow-wrap: anywhere;
}

.next:empty {
  display: none;
}

.next .button {
  flex: none;
}
</style>
