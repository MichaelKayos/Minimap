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
import { useRemote, type PrTab } from './steuerung'

const props = defineProps<{ pr: RemotePr }>()
const { route, go, sessions, handOver, offline, texte } = useRemote()
const t = usePrMessages()
const tabs: PrTab[] = ['overview', 'changes', 'checks', 'discussion']
const tab = computed(() => route.value.prTab ?? 'overview')
const tabWord = (name: PrTab): string =>
  name === 'checks' ? t.value.pullRequests.checks : t.value.pullRequests.tabs[name]
const linked = computed(() => sessions.filter((session) => session.pr === props.pr.number))
const sum = (key: 'added' | 'removed'): number => props.pr.files.reduce((total, file) => total + file[key], 0)
const canHandOver = computed(() => !props.pr.autopilot && props.pr.draft && props.pr.tickets.length > 0 && props.pr.stage === 'refinement')
const opened = ref(new Set(props.pr.files.slice(0, 1).map((file) => file.path)))
function toggle(path: string): void {
  if (!opened.value.delete(path)) opened.value.add(path)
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
    <header class="top sub">
      <button type="button" class="icon-button" :aria-label="texte.back" @click="go({ tab: 'prs' })">
        <AppIcon name="back" />
      </button>
      <h1>{{ pr.title }}</h1>
    </header>
    <p class="state">
      <span>#{{ pr.number }}</span>
      <span>{{ t.pullRequests.stages[pr.stage] }}</span>
      <span>{{ pr.draft ? t.pullRequests.draft : t.pullRequests.open }}</span>
      <span v-if="pr.checks.length" :class="{ bad: ciOf(pr) === 'failed' }">{{ texte.ci[ciOf(pr)] }}</span>
      <span v-if="pr.blocked">{{ pr.blocked }}</span>
    </p>
    <div class="tabs" role="tablist">
      <button
        v-for="name in tabs"
        :key="name"
        type="button"
        role="tab"
        :aria-selected="tab === name"
        @click="go({ tab: 'prs', pr: pr.number, prTab: name })"
      >
        {{ tabWord(name) }}
      </button>
    </div>
    <div class="scroll" role="tabpanel" :aria-label="tabWord(tab)">
      <template v-if="tab === 'overview'">
        <section v-if="pr.autopilot" :class="{ question: pr.question }">
          <h2>{{ texte.autopilot[pr.autopilot] }}</h2>
          <template v-if="pr.question">
            <p>{{ pr.question.subject }}</p>
            <ul class="rows">
              <li v-for="choice in pr.question.choices" :key="choice">{{ choice }}</li>
            </ul>
          </template>
        </section>
        <p v-if="pr.tickets.length" class="progress spaced">
          <progress :value="progressOf(pr).done" :max="progressOf(pr).total" /><span>{{
            texte.tickets(progressOf(pr))
          }}</span>
        </p>
        <section v-if="linked.length">
          <h2>{{ texte.sessionsHere }}</h2>
          <ul class="rows">
            <li v-for="session in linked" :key="session.id">
              <button type="button" class="row-button" @click="go({ tab: 'sessions', session: session.id })">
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
    <div class="dock">
      <button v-if="canHandOver" type="button" class="button primary" :disabled="offline" @click="handOver(pr.number)">
        {{ texte.autopilot.give }}
      </button>
      <button
        type="button"
        class="button"
        :class="{ primary: !canHandOver }"
        :disabled="offline"
        @click="go({ tab: 'prs', pr: pr.number, prTab: tab, form: { pr: pr.number } })"
      >
        <AppIcon name="plus" />{{ pr.question ? texte.autopilot.clarify : texte.startForPr }}
      </button>
    </div>
  </article>
</template>

<style scoped>
.state {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  gap: 2px 14px;
  margin: 0;
  padding: 10px 16px 6px;
  color: var(--muted);
  font-size: var(--text-m);
}

.tabs {
  display: flex;
  flex: none;
  padding: 0 8px;
  border-bottom: 1px solid var(--line);
}

.tabs button {
  flex: 1 1 auto;
  min-height: 44px;
  padding: 0 6px;
  color: var(--muted);
  font-size: var(--text-m);
  background: transparent;
  border: 0;
  border-bottom: 2px solid transparent;
  cursor: pointer;
}

.tabs button[aria-selected='true'] {
  color: var(--text);
  font-weight: 650;
  border-bottom-color: var(--accent);
}

.tabs button:focus-visible {
  outline-offset: -2px;
}

.description,
.plain {
  margin: 0;
  overflow-wrap: anywhere;
}

.question {
  margin-top: 14px;
  padding: 14px;
  background: var(--amber-bg);
  border: 1px solid var(--amber-line);
  border-radius: var(--radius-l);
}

.question :is(h2, p) {
  margin: 0 0 6px;
}

.question li {
  padding: 10px 0;
  border-color: var(--amber-line);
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
  margin-top: 6px;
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

.dock .button {
  flex: 1;
}

@container remote (min-width: 860px) {
  .dock .button {
    flex: none;
    margin-left: auto;
  }
}
</style>
