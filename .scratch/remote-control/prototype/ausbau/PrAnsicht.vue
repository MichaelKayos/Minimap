<script setup lang="ts">
/** Ein Pull Request mit allem, was man unterwegs prüft: Stand, Beschreibung, Änderungen, Prüfungen, Diskussion. */
import { computed, ref, shallowRef, onScopeDispose } from 'vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import DiffTable from '@src/renderer/src/components/ui/DiffTable.vue'
import MarkdownView from '@src/renderer/src/components/preview/MarkdownView.vue'
import { usePrMessages } from '@src/renderer/src/composables/use-pr-messages'
import { createRenderer } from '@src/renderer/src/preview/renderer'
import { sessionStatusWord, statusClass } from '@src/renderer/src/sessions/status'
import { diffLinesOf } from '@src/shared/git/diff-lines'
import { ciOf, progressOf, type RemotePr } from './modell'
import PhoneComposer from '@src/renderer/src/phone/components/composer/PhoneComposer.vue'
import PullTabs from '@src/renderer/src/phone/components/pulls/PullTabs.vue'
import StartOptions from '@src/renderer/src/phone/components/start/StartOptions.vue'
import { useAuswahl } from './angebot'
import Frage from './Frage.vue'
import Kopf from './Kopf.vue'
import Meldung from './Meldung.vue'
import { useRemote, type PrTab } from './steuerung'

const props = defineProps<{ pr: RemotePr }>()
const { route, go, sessions, ideas, ideaStatus, handOver, handBack, start, clarify, offline, rights, drafts, texte } =
  useRemote()
const { offer, choice, pick } = useAuswahl(props.pr.project)
const t = usePrMessages()
const tab = computed(() => route.value.prTab ?? 'overview')
const tabWord = (name: PrTab): string =>
  name === 'checks' ? t.value.pullRequests.checks : t.value.pullRequests.tabs[name]
const linked = computed(() => sessions.filter((session) => session.pr === props.pr.number))
const sum = (key: 'added' | 'removed'): number => props.pr.files.reduce((total, file) => total + file[key], 0)
const canHandOver = computed(() => !props.pr.autopilot && props.pr.draft && props.pr.tickets.length > 0 && props.pr.stage === 'refinement' && !idea.value?.open.length)
const opened = ref(new Set(props.pr.files.slice(0, 1).map((file) => file.path)))
function toggle(path: string): void {
  if (!opened.value.delete(path)) opened.value.add(path)
}
/** Das Gespräch, aus dem der Pull Request entstand. */
const idea = computed(() => ideas.find((item) => item.pr === props.pr.number))
const answer = ref('')
const draftKey = 'pr-' + props.pr.number
const text = computed({ get: () => drafts[draftKey] ?? '', set: (value) => (drafts[draftKey] = value) })
const message = computed(() => [props.pr.question && answer.value, text.value.trim()].filter(Boolean).join('\n\n'))
function submit(): void {
  if (!choice.value) return
  const said = message.value
  text.value = ''
  if (props.pr.question) clarify(props.pr, said, choice.value)
  else start({ ...choice.value, prompt: said, project: props.pr.project, pr: props.pr.number })
}
const html = shallowRef<string>()
const renderer = createRenderer((job, result) => {
  if (job.kind === 'markdowns') html.value = result.htmls?.[0]
})
renderer.render({ kind: 'markdowns', profile: 'chat', texts: [props.pr.description], uiLanguage: 'de' })
onScopeDispose(() => renderer.close())
</script>

<template>
  <article>
    <Kopf :title="pr.title" @back="go({ tab: 'prs' })">
      <span>#{{ pr.number }}</span>
      <span>{{ t.pullRequests.stages[pr.stage] }}</span>
      <span>{{ pr.draft ? t.pullRequests.draft : t.pullRequests.open }}</span>
      <span v-if="pr.checks.length" :class="{ bad: ciOf(pr) === 'failed' }">{{ texte.ci[ciOf(pr)] }}</span>
      <span v-if="pr.blocked">{{ pr.blocked }}</span>
    </Kopf>
    <PullTabs panel="abschnitt" :model-value="tab" @update:model-value="go({ tab: 'prs', pr: pr.number, prTab: $event })" />
    <div class="scroll" id="abschnitt" role="tabpanel" :aria-label="tabWord(tab)">
      <template v-if="tab === 'overview'">
        <Frage v-if="pr.question" v-model="answer" :question="pr.question" :heading="texte.autopilot.question" />
        <div v-else-if="pr.autopilot" class="autopilot" role="status">
          <span class="status-label" :class="statusClass(pr.autopilot === 'running' ? 'running' : 'free')"
            ><span class="status-dot" /><span class="status-word">{{ texte.autopilot[pr.autopilot] }}</span></span
          >
          <button
            v-if="pr.autopilot === 'queued'"
            type="button"
            class="button"
            :disabled="offline || !rights.start"
            @click="handBack(pr.number)"
          >
            {{ texte.autopilot.takeBack }}
          </button>
        </div>
        <button v-if="idea" type="button" class="row-button talk" @click="go({ tab: 'idea', idea: idea.id })">
          <span class="row-title">{{ texte.idea.talk }}</span
          ><span class="row-meta">{{ ideaStatus(idea).word }}</span>
        </button>
        <p v-if="pr.tickets.length" class="progress spaced">
          <progress
            :value="progressOf(pr).done"
            :max="progressOf(pr).total"
            :aria-label="texte.tickets(progressOf(pr))"
          /><span>{{
            texte.tickets(progressOf(pr))
          }}</span>
        </p>
        <section v-if="linked.length">
          <h2>{{ texte.sessionsHere }}</h2>
          <ul class="rows">
            <li v-for="session in linked" :key="session.id">
              <button type="button" class="row-button" @click="go({ tab: 'prs', pr: pr.number, session: session.id })">
                <span class="row-title">{{ session.title }}</span>
                <span class="row-meta">
                  <span class="status-label" :class="statusClass(session.status)"
                    ><span class="status-dot" /><span class="status-word">{{
                      sessionStatusWord(session.status)
                    }}</span></span
                  >
                  <span>{{ texte.place[session.place] }}</span>
                  <span class="end">{{ texte.minutes(session.ago) }}</span>
                </span>
              </button>
            </li>
          </ul>
        </section>
        <section>
          <h2>{{ t.pullRequests.description }}</h2>
          <MarkdownView v-if="html" :html="html" :context="{ profile: 'chat' }" class="description" />
          <p v-else class="plain">{{ pr.description }}</p>
        </section>
        <section v-if="pr.tickets.length">
          <h2>{{ texte.ticketsHeading }}</h2>
          <ul class="rows">
            <li v-for="ticket in pr.tickets" :key="ticket.name" class="pairs">
              <span>{{ ticket.name }}</span
              ><span class="quiet">{{ ticket.state }}</span>
            </li>
          </ul>
        </section>
        <section>
          <h2>{{ texte.details }}</h2>
          <dl class="facts">
            <dt>{{ texte.project }}</dt>
            <dd>{{ pr.project }}</dd>
            <dt>{{ t.pullRequests.assignee }}</dt>
            <dd>{{ pr.assignee }}</dd>
            <dt>{{ texte.fields.branch }}</dt>
            <dd>{{ pr.branch }} → {{ pr.base }}</dd>
            <dt>{{ t.pullRequests.changes }}</dt>
            <dd>{{ texte.commits(pr.commits) }}, {{ texte.files(pr.files.length) }}</dd>
          </dl>
        </section>
      </template>
      <template v-else-if="tab === 'changes'">
        <p class="sum">{{ texte.files(pr.files.length) }} · +{{ sum('added') }} −{{ sum('removed') }}</p>
        <section v-for="file in pr.files" :key="file.path" class="file">
          <button type="button" :aria-expanded="opened.has(file.path)" @click="toggle(file.path)">
            <AppIcon :name="opened.has(file.path) ? 'down' : 'right'" />
            <span class="path">{{ file.path }}</span>
            <span class="quiet">+{{ file.added }} −{{ file.removed }}</span>
          </button>
          <div v-if="opened.has(file.path)" class="patch"><DiffTable :view="diffLinesOf(file.patch)" :sides="['new']" wrap /></div>
        </section>
      </template>
      <ul v-else-if="tab === 'checks'" class="rows spaced">
        <li v-for="check in pr.checks" :key="check.name" class="pairs">
          <span>{{ check.name }}</span>
          <span class="quiet"
            ><span :class="{ bad: check.state === 'failed' }">{{ texte.check[check.state] }}</span
            ><template v-if="check.duration"> · {{ check.duration }}</template></span
          >
        </li>
      </ul>
      <template v-else>
        <p v-if="!pr.comments.length" class="empty">{{ texte.noComments }}</p>
        <ul class="rows spaced">
          <li v-for="(comment, index) in pr.comments" :key="index" class="comment">
            <p class="row-meta">
              <b>{{ comment.author }}</b
              ><span>{{ comment.resolved ? t.pullRequests.resolved : texte.open }}</span
              ><span class="end">{{ texte.minutes(comment.ago) }}</span>
            </p>
            <p v-if="comment.place" class="path">{{ comment.place }}</p>
            <p>{{ comment.text }}</p>
          </li>
        </ul>
      </template>
    </div>
    <Meldung v-if="pr.failed" :text="texte.failed.handOver" @retry="handOver(pr.number)" />
    <div v-if="!rights.start" class="dock">
      <p>{{ texte.noRight }}</p>
      <button type="button" class="button" @click="go({ tab: 'device' })">{{ texte.toDevice }}</button>
    </div>
    <div v-else class="dock">
      <button v-if="canHandOver" type="button" class="button give" :disabled="offline" @click="handOver(pr.number)">
        {{ texte.autopilot.give }}
      </button>
      <PhoneComposer
        v-model="text"
        :label="pr.question ? texte.idea.own : texte.startForPr"
        :placeholder="pr.question ? texte.idea.own : texte.startForPr"
        :action="pr.question ? texte.idea.answer : undefined"
        :ready="!offline && !!message"
        @send="submit"
      >
        <template #options><StartOptions :offer="offer" :choice="choice" @pick="pick" /></template>
      </PhoneComposer>
    </div>
  </article>
</template>

<style scoped>
.description,
.plain {
  margin: 0;
  overflow-wrap: anywhere;
}

.autopilot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 44px;
  margin-top: 8px;
}

.pairs {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 11px 0;
}

.quiet,
.sum {
  flex: none;
  color: var(--muted);
  font-size: var(--text-m);
  font-variant-numeric: tabular-nums;
}

.sum {
  margin: 14px 0 6px;
}

.spaced {
  margin-top: 14px;
}

.file {
  border-top: 1px solid var(--line);
}

.file > button {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  min-height: 48px;
  padding: 6px 0;
  color: inherit;
  text-align: left;
  background: transparent;
  border: 0;
  cursor: pointer;
}

.path {
  flex: 1;
  min-width: 0;
  color: var(--text);
  font: var(--text-m) / 1.4 var(--mono);
  overflow-wrap: anywhere;
}

.patch {
  margin: 0 -16px 12px;
  padding: 6px 0;
  font: var(--text-s) / 1.6 var(--mono);
  background: var(--inset);
}

.comment {
  padding: 12px 0;
}

.comment p {
  margin: 0 0 6px;
}

.comment b {
  color: var(--text);
}

.give {
  flex: 1 1 100%;
}
</style>
