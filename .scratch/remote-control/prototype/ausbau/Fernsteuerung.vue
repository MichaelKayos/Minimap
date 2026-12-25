<script setup lang="ts">
/** Remote Control auf dem Handy: links bzw. zuerst die Liste, daneben oder darüber eine Session, ein PR oder das Formular. */
import { computed } from 'vue'
import { useClickdummy } from '@clickdummy/kit'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import { statusCountWord } from '@src/renderer/src/sessions/status'
import { GitPullRequest, Lightbulb, Smartphone } from '@lucide/vue'
import { useRemote, type Tab } from './steuerung'
import SessionListe from './SessionListe.vue'
import SessionAnsicht from './SessionAnsicht.vue'
import PrListe from './PrListe.vue'
import PrAnsicht from './PrAnsicht.vue'
import NeueSession from './NeueSession.vue'
import Geraet from './Geraet.vue'
import IdeeStart from './IdeeStart.vue'
import IdeeAnsicht from './IdeeAnsicht.vue'

const wide = useClickdummy().isOn('breit')
const { route, go, waiting, find, prs, offline, findIdea, ideas, texte } = useRemote()
const idea = computed(() => findIdea(route.value.idea))
const questions = computed(() => ideas.filter((item) => item.open.length).length)
const stuck = computed(() => prs.filter((item) => item.autopilot === 'question').length)
const session = computed(() => find(route.value.session))
const pr = computed(() => prs.find((item) => item.number === route.value.pr))
const detail = computed(() => !!(route.value.form ?? idea.value ?? session.value ?? pr.value))
const tabs: Tab[] = ['idea', 'sessions', 'prs', 'device']
const count = computed<Record<Tab, number>>(() => ({ idea: questions.value, sessions: waiting.value, prs: stuck.value, device: 0 }))
</script>

<template>
  <div class="stage" :class="{ wide }">
    <div class="remote">
      <p v-if="offline" class="offline" role="alert">
        <AppIcon name="warning" />Verbindung verloren · {{ texte.asOf }}
      </p>
      <div class="panes" :class="{ detail }">
        <div class="master">
          <IdeeStart v-if="route.tab === 'idea'" />
          <SessionListe v-else-if="route.tab === 'sessions'" />
          <PrListe v-else-if="route.tab === 'prs'" />
          <Geraet v-else />
          <nav class="tabs" aria-label="Remote Control">
            <button
              v-for="tab in tabs"
              :key="tab"
              type="button"
              :aria-current="route.tab === tab ? 'page' : undefined"
              @click="go({ tab })"
            >
              <Smartphone v-if="tab === 'device'" :size="20" :stroke-width="1.5" aria-hidden="true" />
              <Lightbulb v-else-if="tab === 'idea'" :size="20" :stroke-width="1.5" aria-hidden="true" />
              <GitPullRequest v-else-if="tab === 'prs'" :size="20" :stroke-width="1.5" aria-hidden="true" />
              <AppIcon v-else name="cards" />
              <span>{{ texte.tabs[tab] }}</span>
              <small
                v-if="count[tab]"
                class="status-needs-you status-word"
                :aria-label="`${count[tab]} ${statusCountWord('needs-you', count[tab])}`"
                >{{ texte.waiting(count[tab]) }}</small
              >
            </button>
          </nav>
        </div>
        <NeueSession v-if="route.form" :key="JSON.stringify(route.form)" class="view" />
        <IdeeAnsicht v-else-if="idea" :key="idea.id" :idea="idea" class="view" />
        <SessionAnsicht v-else-if="session" :key="session.id" :session="session" class="view" />
        <PrAnsicht v-else-if="pr" :key="pr.number" :pr="pr" class="view" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.stage {
  display: grid;
  grid-template-rows: minmax(0, 1fr);
  place-items: center;
  height: 100dvh;
  background: var(--sidebar);
}

/* Der Handyrahmen gehört zum Clickdummy, nicht zur App; auf einem echten Handy fällt er weg. */
.remote {
  container: remote / inline-size;
  display: flex;
  flex-direction: column;
  width: 390px;
  height: min(844px, calc(100dvh - 32px));
  overflow: clip;
  background: var(--base);
  border: 1px solid var(--line-strong);
  border-radius: 28px;
}

.wide .remote {
  width: 100%;
  height: 100%;
  border: 0;
  border-radius: 0;
}

@media (max-width: 500px) {
  .remote {
    width: 100%;
    height: 100%;
    border: 0;
    border-radius: 0;
  }
}

.offline {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  padding: 10px 16px;
  color: var(--red);
  font-size: var(--text-m);
  background: var(--red-bg);
  border-bottom: 1px solid var(--red-line);
}

.panes {
  display: flex;
  flex: 1;
  min-height: 0;
}

.master,
.view {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

.panes.detail .master {
  display: none;
}

@container remote (min-width: 860px) {
  .master,
  .panes.detail .master {
    display: flex;
    flex: 0 0 360px;
    border-right: 1px solid var(--line);
  }
}

.tabs {
  display: flex;
  flex: none;
  padding: 4px 8px max(4px, env(safe-area-inset-bottom));
  background: var(--sidebar);
  border-top: 1px solid var(--line);
}

.tabs button {
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  gap: 2px;
  min-width: 0;
  min-height: 62px;
  padding: 6px 2px 4px;
  color: var(--muted);
  font-size: var(--text-m);
  line-height: 1.2;
  background: transparent;
  border: 0;
  border-radius: var(--radius-m);
  cursor: pointer;
}

.tabs button[aria-current] {
  color: var(--text);
  font-weight: 650;
  background: var(--selected);
}

.tabs button:focus-visible {
  outline-offset: -2px;
}

.tabs small {
  display: block;
  font-size: var(--text-s);
  line-height: 1.2;
  white-space: nowrap;
}

/* Fingerbreite Ziele und Felder ab 16 px: Darunter vergrößert iOS die Seite beim Tippen. */
.remote :deep(:is(.button, .segmented > button)) {
  min-height: 44px;
}

.remote :deep(.icon-button) {
  width: 44px;
  height: 44px;
}

.remote :deep(:is(input:not([type='checkbox'], [type='radio']), select, textarea)) {
  min-height: 44px;
  font-size: var(--text-l);
}

.remote :deep(.ui-icon) {
  flex: none;
  width: 20px;
  height: 20px;
}

/* Kopf und rollender Inhalt, in jeder Ansicht gleich. */
.remote :deep(.top) {
  display: flex;
  flex: none;
  align-items: center;
  gap: 8px;
  min-height: 60px;
  box-sizing: border-box;
  padding: 8px 16px;
}

.remote :deep(.top h1) {
  flex: 1;
  min-width: 0;
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  line-height: 1.25;
}

.remote :deep(.top.sub) {
  padding-left: 6px;
  border-bottom: 1px solid var(--line);
}

.remote :deep(.top.sub h1) {
  display: -webkit-box;
  overflow: hidden;
  font-size: var(--text-l);
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.remote :deep(.scroll) {
  flex: 1;
  min-height: 0;
  padding: 0 16px 24px;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.remote :deep(.rows) {
  margin: 0;
  padding: 0;
  list-style: none;
}

.remote :deep(.row-button) {
  display: block;
  width: calc(100% + 16px);
  margin: 0 -8px;
  padding: 11px 8px;
  color: inherit;
  text-align: left;
  background: transparent;
  border: 0;
  border-radius: var(--radius-m);
  cursor: pointer;
}

.remote :deep(.row-button:is(:hover, [aria-current])) {
  background: var(--hover);
}

.remote :deep(.row-button:focus-visible) {
  outline-offset: -2px;
}

.remote :deep(.rows > li + li) {
  border-top: 1px solid var(--line);
}

.remote :deep(.row-title) {
  display: -webkit-box;
  overflow: hidden;
  font-weight: 600;
  font-size: var(--text-reader);
  line-height: 1.35;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.remote :deep(:is(.row-meta, .parts)) {
  display: flex;
  gap: 2px 10px;
}

.remote :deep(.parts) {
  flex: 1;
  flex-wrap: wrap;
  align-items: center;
  min-width: 0;
}

.remote :deep(.row-meta) {
  margin-top: 4px;
  color: var(--muted);
  font-size: var(--text-m);
}

.remote :deep(.end) {
  margin-left: auto;
  font-variant-numeric: tabular-nums;
}

.remote :deep(.word) {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.remote :deep(.bad) {
  color: var(--red);
}

.remote :deep(:where(h2)) {
  margin: 22px 0 6px;
  font-size: var(--text-base);
  font-weight: 650;
}

.remote :deep(.empty) {
  margin: 48px 0;
  color: var(--muted);
  text-align: center;
}

.remote :deep(.facts) {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 8px 16px;
  margin: 0;
  font-size: var(--text-m);
}

.remote :deep(.facts dt) {
  color: var(--muted);
}

.remote :deep(.facts dd) {
  margin: 0;
  overflow-wrap: anywhere;
}

.remote :deep(.progress) {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 6px;
  font-size: var(--text-m);
  font-variant-numeric: tabular-nums;
}

.remote :deep(progress) {
  flex: 1;
  height: 4px;
  overflow: hidden;
  background: var(--line-strong);
  border: 0;
  border-radius: 2px;
  appearance: none;
}

.remote :deep(progress::-webkit-progress-bar) {
  background: var(--line-strong);
}

.remote :deep(progress::-webkit-progress-value) {
  background: var(--accent);
}

/* Die Aktion am unteren Rand, in Reichweite des Daumens. */
.remote :deep(.dock) {
  display: flex;
  flex: none;
  gap: 8px;
  align-items: center;
  padding: 10px 16px max(10px, env(safe-area-inset-bottom));
  background: var(--sidebar);
  border-top: 1px solid var(--line);
}
</style>
