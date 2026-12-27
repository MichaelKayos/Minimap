<script setup lang="ts">
import { computed, nextTick, useTemplateRef } from 'vue'
import { Activity, Cpu, Folder, GitBranch, Paperclip, Quote, X } from '@lucide/vue'
import { nativeStatus, type NativeSnapshot } from '../../../../shared/sessions/native-session'
import { useMessages } from '../../composables/use-i18n'
import { referenceName, removeReference } from '../../sessions/native-references'
import { statusClass } from '../../sessions/status'
import { useSessionBranch } from '../../composables/use-session-branch'
import { useNativeChatStore, type Draft } from '../../stores/native-chat'
import { providerLabel } from '../../sessions/session-identity'
import { useAccountsStore } from '../../stores/accounts'
import { useSessionsStore } from '../../stores/sessions'
import { targets } from '../../../../shared/provider-settings'
import NativeSystemPrompt from './NativeSystemPrompt.vue'

const props = defineProps<{ snapshot: NativeSnapshot; draft: Draft; cwd?: string | undefined; viewOnly?: boolean }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeOptions)
const sessions = useSessionsStore()
const accounts = useAccountsStore()
/** Der Kontoname, wenn der Anbieter mehrere hat, sonst die Nummer wie im Filter. */
const account = computed(
  () =>
    accounts.nameOf({ kind: 'native', providerId: props.snapshot.providerId }) ??
    sessions.sessions?.find((row) => row.id === props.snapshot.sessionId)?.accountNumber
)
const status = computed(() => nativeStatus(props.snapshot))
const current = computed(() =>
  props.snapshot.phase === 'active' ? props.snapshot.config : props.snapshot.lastRun?.config
)
const folder = computed(() => current.value?.cwd ?? props.cwd)
const branch = useSessionBranch(() => folder.value)

const references = computed(() =>
  props.draft.references.map((item) => ({ label: referenceName(item, messages.value), skill: item.kind === 'skill' }))
)
const count = computed(() => references.value.length + Number(!!props.draft.quote))
const ollama = computed(() => String(props.snapshot.providerId) === targets.ollama.instanceId)
/** Was die Angaben zeigen; Fehlendes heißt „unbekannt“. */
const shown = computed(() => ({
  folder: folder.value ?? t.value.unknown,
  branch: branch.value ?? t.value.unknown,
  account: account.value ?? t.value.unknown
}))
const removable = (item: { skill: boolean }): boolean => !props.viewOnly && !item.skill

const chat = useNativeChatStore()
const list = useTemplateRef('list')
const section = useTemplateRef('section')
// Skills hängen am Text des Entwurfs und gehen nur mit ihm.
function remove(index: number | 'quote') {
  if (props.viewOnly) return
  // Geändert wird der Entwurf im Store, derselbe, den das Eingabefeld zeigt.
  const draft = chat.draftFor(props.snapshot.sessionId)
  const position = index === 'quote' ? 0 : index + Number(!!draft.quote)
  if (index === 'quote') draft.quote = ''
  else removeReference(draft, index)
  // Der Fokus bleibt in der Liste: beim nächsten entfernbaren Eintrag, sonst beim vorigen.
  void nextTick(() => {
    const items = Array.from(list.value?.children ?? [], (item) => item.querySelector('button'))
    const next = items.slice(position).find(Boolean) ?? items.slice(0, position).findLast(Boolean)
    ;(next ?? list.value ?? section.value)?.focus({ preventScroll: true })
  })
}
</script>

<template>
  <div class="context-details">
    <dl class="facts">
      <dt><Folder :size="12" aria-hidden="true" />{{ t.cwd }}</dt>
      <dd dir="auto">{{ shown.folder }}</dd>
      <dt><GitBranch :size="12" aria-hidden="true" />{{ t.branch }}</dt>
      <dd dir="auto">{{ shown.branch }}</dd>
      <dt><Cpu :size="12" aria-hidden="true" />{{ t.provider }}</dt>
      <dd>{{ providerLabel({ kind: 'native', providerId: snapshot.providerId }, messages.providerSettings) }}</dd>
      <dt>{{ messages.providerSettings.account }}</dt>
      <dd>{{ shown.account }}</dd>
      <dt><Activity :size="12" aria-hidden="true" />{{ t.phase }}</dt>
      <dd class="status-label" role="status" :class="statusClass(status)">
        <span class="status-dot" aria-hidden="true"></span>{{ messages.status.session[status] }}
      </dd>
    </dl>
    <section ref="section" class="draft" tabindex="-1">
      <h2><Paperclip :size="12" aria-hidden="true" />{{ t.references }}</h2>
      <span class="count">{{ count || t.none }}</span>
      <ul v-if="count" ref="list" tabindex="0" :aria-label="t.references">
        <li v-if="draft.quote" class="excerpt">
          <Quote :size="12" aria-hidden="true" />
          <span dir="auto">{{ draft.quote }}</span>
          <button
            v-if="!viewOnly"
            type="button"
            class="icon-button remove"
            :aria-label="t.measure.remove(t.measure.quote)"
            @click="remove('quote')"
          >
            <X :size="12" aria-hidden="true" />
          </button>
        </li>
        <li v-for="(item, index) in references" :key="index">
          <span dir="auto">{{ item.label }}</span>
          <button
            v-if="removable(item)"
            type="button"
            class="icon-button remove"
            :aria-label="t.measure.remove(item.label)"
            @click="remove(index)"
          >
            <X :size="12" aria-hidden="true" />
          </button>
        </li>
      </ul>
    </section>
    <NativeSystemPrompt v-if="ollama" :session-id="snapshot.sessionId" />
  </div>
</template>

<style scoped>
.context-details {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
  color: var(--text);
  font-size: var(--text-m);
  line-height: 1.45;
  overflow-wrap: anywhere;
}
dl {
  display: grid;
  grid-template-columns: minmax(0, 39%) minmax(0, 1fr);
  gap: 8px 10px;
  margin: 0;
  align-items: baseline;
}
dt,
h2,
.count {
  color: var(--composer-label);
  font-size: var(--text-s);
  font-weight: 400;
}
.facts dt,
h2,
.excerpt {
  display: flex;
  align-items: center;
  gap: 7px;
}
.context-details svg {
  flex: 0 0 12px;
  width: 12px;
  height: 12px;
  max-width: 12px;
  max-height: 12px;
  stroke-width: 1.75;
}
dd,
h2 {
  margin: 0;
}
dd,
li {
  user-select: text;
}
.draft {
  border-top: 1px solid var(--composer-edge);
  padding-top: 12px;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 6px;
}
ul {
  grid-column: 1 / -1;
  list-style: none;
  margin: 0;
  padding: 6px 9px;
  max-height: 9em;
  overflow: auto;
  border-radius: var(--radius-m);
  background: var(--composer-control);
}
li {
  padding-block: 3px;
  display: flex;
  align-items: flex-start;
  gap: 7px;
}
li > span {
  flex: 1;
  min-width: 0;
}
.remove {
  flex: none;
  margin-block: -2px;
}
.excerpt {
  align-items: flex-start;
  white-space: pre-wrap;
}
.excerpt svg {
  margin-top: 2px;
  color: var(--composer-label);
}
</style>
