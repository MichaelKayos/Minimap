<script setup lang="ts">
/**
 * Das Wort in der Statusleiste (`EnvironmentStatusBar.vue`, agenten-zugriff/17, Spec „Sichtbar und widerrufbar“): wer
 * gerade liest, sieht oder steuert, mit „+n“ für weitere. Ohne Farbe: Amber und Blau meinen die Status der Sessions
 * (DESIGN.md); auch „fragt an“ steht ohne Farbe (Abnahme). Ein Klick öffnet die Liste mit „Beenden“ wie das Feld der
 * Kontingente (`ProviderQuota.vue`, `popover`). Offene Anfragen stehen als eigenes Wort davor; ein Klick darauf gibt
 * der Karte den Fokus. Ohne Zugriff und ohne Anfrage steht nichts da. Die Statusleiste steht, solange die Umgebung steht:
 * Hier hört das Fenster darum auch auf das, was ein Agent mit der Stufe Steuern zeigen will (agenten-zugriff/10).
 */
import { computed, useId, watch } from 'vue'
import { useEndAccess } from '../../composables/access-focus'
import { accessAnnouncement, askingWord, statusWord, wordParts } from '../../agent-access/access-view'
import { announce } from '../../composables/use-announcer'
import { useFollowers } from '../../composables/use-followers'
import { useMessages } from '../../composables/use-i18n'
import { useNow } from '../../composables/use-now'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { useAgentAccessStore } from '../../stores/agent-access'
import { useAgentSteeringStore } from '../../stores/agent-steering'
import { useEnvironmentStore } from '../../stores/environment'
import AccessList from './AccessList.vue'
import AccessWord from './AccessWord.vue'

const store = useAgentAccessStore()
const environments = useEnvironmentStore()
const actions = useSidebarActions()
useFollowers([{ follow: () => store.follow() }, useAgentSteeringStore()])
const t = useMessages()
const now = useNow()
const id = useId()

const word = computed(() => statusWord(store.access))
const asking = computed(() => askingWord(store.access.requests))
const words = computed(() => {
  const requests = store.access.requests
  return {
    asking: wordParts(asking.value ?? '', requests.length === 1 ? requests[0]?.name : undefined),
    word: wordParts(word.value?.text ?? '', word.value?.name)
  }
})
/** Neue Anfragen und Zugriffe sagt der Live-Bereich des Fensters an, ohne Fokus und ohne Ton (Impeccable-Kritik). */
watch(
  () => ({ asking: asking.value, word: word.value?.text }),
  (next, previous) => announce(accessAnnouncement(previous, next))
)
const label = computed(() =>
  [t.value.agentAccess.list.title, word.value?.text, word.value?.more].filter(Boolean).join(' · ')
)
const folder = computed(() => environments.environment?.name ?? '')
const listFailure = computed(() => (store.failure?.where === 'list' ? store.failure.text : undefined))

function showRequest(): void {
  document.querySelector<HTMLElement>('[data-access-request]')?.focus()
}

/** Verschwindet mit dem letzten Eintrag auch das Feld samt Fokus, geht er weiter (`access-focus.ts`). */
const { end, ending } = useEndAccess(
  () => store.access,
  (holder) => store.revoke(holder),
  () => document.getElementById(id)
)

function endAll(): void {
  void ending(store.revokeAll())
}

function settings(): void {
  document.getElementById(id)?.hidePopover?.()
  void actions.settings('mcp-server')
}
</script>

<template>
  <div v-if="word || asking" class="access-status" data-access-status>
    <button v-if="asking" type="button" class="asking" :title="asking" @click="showRequest">
      <AccessWord :parts="words.asking" />
    </button>
    <template v-if="word">
      <button type="button" class="word" :popovertarget="id" :aria-label="label" :title="word.text">
        <AccessWord :parts="words.word" :more="word.more" />
      </button>
      <section
        :id="id"
        popover="auto"
        :aria-label="t.agentAccess.list.title"
        class="access-popover"
        :data-beside-request="asking ? '' : undefined"
      >
        <header>
          <span>{{ t.agentAccess.list.title }}</span>
          <button type="button" class="button quiet small" @click="endAll">
            {{ t.agentAccess.list.endAll }}
          </button>
        </header>
        <AccessList
          :grants="store.access.grants"
          :folder="folder"
          :now="now"
          :failure="listFailure"
          compact
          @end="end"
        />
        <footer>
          <button type="button" class="button quiet small" @click="settings">{{ t.agentAccess.list.settings }}</button>
        </footer>
      </section>
    </template>
  </div>
</template>

<style scoped>
.access-status {
  display: flex;
  flex: 0 1 auto;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding-left: 6px;
  border-inline-start: 1px solid var(--line);
}

.access-status > button {
  display: flex;
  align-items: center;
  min-width: 0;
  max-width: 280px;
  height: 24px;
  padding: 0 6px;
  color: inherit;
  font: inherit;
  background: none;
  border: 0;
  border-radius: var(--radius-s);
  cursor: pointer;
}

.access-status > button:hover {
  color: var(--text);
  background: var(--hover);
}

.access-status > .asking {
  color: var(--text);
}

.access-status > button:focus-visible {
  outline-offset: -2px;
}

/* Wie das Feld der Kontingente, ohne Schatten (DESIGN.md): Ton und Linie trennen. */
.access-popover {
  position: fixed;
  inset: auto 12px 34px auto;
  width: min(360px, calc(100vw - 24px));
  max-height: calc(100vh - 54px);
  box-sizing: border-box;
  margin: 0;
  padding: 10px 14px;
  overflow: auto;
  color: var(--text);
  font-size: var(--text-m);
  background: var(--surface);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
}

/* Steht unten rechts die Karte einer Anfrage (`OperationStack.vue`, 340 px), öffnet die Liste links daneben. */
.access-popover[data-beside-request] {
  inset-inline-end: max(12px, min(calc(var(--right-track, 0px) + 360px), calc(100vw - 372px)));
}

.access-popover header,
.access-popover footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.access-popover header {
  padding-bottom: 6px;
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 600;
  border-bottom: 1px solid var(--line);
}

.access-popover footer {
  justify-content: flex-end;
  padding-top: 6px;
  border-top: 1px solid var(--line);
}
</style>
