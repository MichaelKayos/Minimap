<script setup lang="ts">
/** Das Grilling: links das Gespräch mit einer Frage nach der anderen, daneben der Entwurf, der mit jeder Antwort wächst. */
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import ReadingRow from '@src/renderer/src/components/sessions/ReadingRow.vue'
import { useReadingHistory } from '@src/renderer/src/composables/use-reading-history'
import { groupHistory } from '@src/renderer/src/sessions/reading'
import { sessionStatusWord, statusClass } from '@src/renderer/src/sessions/status'
import { sessionIdSchema } from '@src/shared/brands'
import * as v from 'valibot'
import type { Idea } from './ideen'
import { useRemote } from './steuerung'

const props = defineProps<{ idea: Idea }>()
const { route, go, prs, answer, publish, handOver, offline, texte } = useRemote()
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
const question = computed(() => props.idea.open[0])
const status = computed(() => (props.idea.thinking ? 'running' : question.value ? 'needs-you' : 'free'))
const pr = computed(() => prs.find((item) => item.number === props.idea.pr))
const choice = ref('')
const own = ref('')
watch(question, (next) => {
  choice.value = next?.recommended ?? ''
  own.value = ''
  void nextTick(() => scroller.value?.scrollTo({ top: scroller.value.scrollHeight }))
}, { immediate: true })
const reply = computed(() => own.value.trim() || choice.value)
</script>

<template>
  <article>
    <header class="top sub">
      <button type="button" class="icon-button" :aria-label="texte.back" @click="go({ tab: 'idea' })">
        <AppIcon name="back" />
      </button>
      <h1>{{ idea.title }}</h1>
    </header>
    <div class="line">
      <span class="status-label" :class="statusClass(status)" role="status"
        ><span class="status-dot" /><span class="status-word">{{ sessionStatusWord(status) }}</span></span
      >
      <span>{{ idea.project }}</span>
      <button v-if="pr" type="button" class="chip-button" @click="go({ tab: 'prs', pr: pr.number, prTab: 'overview' })">
        #{{ pr.number }}
      </button>
    </div>
    <div class="segmented views" role="group">
      <button type="button" :aria-pressed="!showsDraft" @click="show(false)">{{ texte.idea.talk }}</button>
      <button type="button" :aria-pressed="showsDraft" @click="show(true)">{{ texte.idea.draft }}</button>
    </div>

    <div v-if="!showsDraft" ref="scroller" class="scroll chat" tabindex="0" :aria-label="texte.history">
      <ReadingRow v-for="row in rows" :key="row.key" :row="row" :rendered="rendered" assistant="Claude" />
      <section v-if="question" class="question">
        <h2>{{ question.subject }}</h2>
        <label v-for="item in question.choices" :key="item" :class="{ passed: own.trim() }"
          ><input v-model="choice" type="radio" :value="item" @change="own = ''" /><span
            >{{ item }}<small v-if="item === question.recommended">{{ texte.idea.recommended }}</small></span
          ></label
        >
        <textarea v-model="own" rows="2" :placeholder="texte.idea.own" :aria-label="texte.idea.own" />
      </section>
    </div>
    <div v-else class="scroll">
      <section>
        <h2>{{ texte.idea.outcome }}</h2>
        <p>{{ idea.outcome || '–' }}</p>
      </section>
      <section v-if="idea.decisions.length">
        <h2>{{ texte.idea.decisions }}</h2>
        <ol class="rows">
          <li v-for="(item, index) in idea.decisions" :key="item.topic" class="decision">
            <span class="quiet">D{{ index + 1 }} {{ item.topic }}</span
            ><span>{{ item.answer }}</span>
          </li>
        </ol>
      </section>
      <section v-if="idea.open.length">
        <h2>{{ texte.idea.open }}</h2>
        <ul class="rows">
          <li v-for="item in idea.open" :key="item.subject" class="decision">{{ item.subject }}</li>
        </ul>
      </section>
      <section v-if="idea.tickets.length">
        <h2>{{ texte.ticketsHeading }}</h2>
        <ol class="rows">
          <li v-for="ticket in idea.tickets" :key="ticket" class="decision">{{ ticket }}</li>
        </ol>
      </section>
      <section>
        <h2>GitHub</h2>
        <dl class="facts">
          <dt>{{ texte.idea.repository }}</dt>
          <dd>{{ idea.repository }} · {{ idea.isPublic ? texte.idea.public : texte.idea.private }}</dd>
          <dt>{{ texte.pr }}</dt>
          <dd>{{ pr ? `#${pr.number}` : texte.idea.local }}</dd>
        </dl>
      </section>
    </div>

    <div v-if="question && !showsDraft" class="dock">
      <button type="button" class="button primary" :disabled="offline || !reply" @click="answer(idea, reply)">
        {{ texte.idea.answer }}
      </button>
    </div>
    <div v-else-if="!pr" class="dock">
      <button type="button" class="button" :class="{ primary: !question }" :disabled="offline || idea.thinking" @click="publish(idea)">
        {{ texte.idea.publish }}
      </button>
    </div>
    <div v-else-if="!question && !pr.autopilot" class="dock">
      <button type="button" class="button primary" :disabled="offline" @click="handOver(pr.number)">
        {{ texte.autopilot.give }}
      </button>
    </div>
    <div v-else-if="pr.autopilot" class="dock">
      <p>{{ texte.autopilot[pr.autopilot] }}</p>
      <button type="button" class="button" @click="go({ tab: 'prs' })">{{ texte.tabs.prs }}</button>
    </div>
  </article>
</template>

<style scoped>
.line {
  display: flex;
  flex: none;
  align-items: center;
  gap: 14px;
  min-height: 40px;
  padding: 0 16px;
  color: var(--muted);
  font-size: var(--text-m);
}

.chip-button {
  margin-left: auto;
}

.views {
  flex: none;
  margin: 0 16px 8px;
}

.views button {
  flex: 1;
}

.chat {
  --reading-gutter: 72px;
  container-type: inline-size;
}

.chat :deep(.message-body > :first-child) {
  margin-top: 0;
}

.chat :deep(.message-body > :last-child) {
  margin-bottom: 0;
}

.chat :deep(.message.user .message-body) {
  justify-self: start;
  max-width: 100%;
  padding: 8px 12px;
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
}

.question {
  margin-top: 16px;
  padding: 14px;
  background: var(--amber-bg);
  border: 1px solid var(--amber-line);
  border-radius: var(--radius-l);
}

.question h2 {
  margin: 0 0 8px;
}

.question label {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  padding: 4px 0;
  border-top: 1px solid var(--amber-line);
}

.question label.passed {
  color: var(--muted);
}

.question small {
  display: block;
  color: var(--muted);
  font-size: var(--text-s);
}

.question textarea {
  display: block;
  width: 100%;
  margin-top: 8px;
}

section > p {
  margin: 0;
}

.decision {
  display: grid;
  gap: 2px;
  padding: 10px 0;
}

.quiet {
  color: var(--muted);
  font-size: var(--text-m);
}

.dock p {
  flex: 1;
  margin: 0;
}

.dock > .button:only-child {
  flex: 1;
}

@container remote (min-width: 860px) {
  .views {
    width: 320px;
  }

  .question {
    max-width: 640px;
    margin-left: 72px;
  }

  .dock > .button:only-child {
    flex: none;
    margin-left: auto;
  }
}
</style>
