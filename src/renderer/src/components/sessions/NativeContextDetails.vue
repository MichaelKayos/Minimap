<script setup lang="ts">
import { computed } from 'vue'
import { Activity, Cpu, Folder, GitBranch, Paperclip, Quote } from '@lucide/vue'
import { nativeStatus, type NativeSnapshot } from '../../../../shared/sessions/native-session'
import { useMessages } from '../../composables/use-i18n'
import { referenceName } from '../../sessions/native-references'
import { statusClass } from '../../sessions/status'
import { useEnvironmentStore } from '../../stores/environment'
import { useGitBranchStore } from '../../stores/git-branch'
import type { Draft } from '../../stores/native-chat'
import { useWorktreesStore } from '../../stores/worktrees'
import { providerLabel } from '../../sessions/session-identity'
import { useSessionsStore } from '../../stores/sessions'
import { targets } from '../../../../shared/provider-settings'
import NativeSystemPrompt from './NativeSystemPrompt.vue'

const props = defineProps<{ snapshot: NativeSnapshot; draft: Draft; cwd?: string | undefined }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeOptions)
const environment = useEnvironmentStore()
const sessions = useSessionsStore()
const account = computed(() => sessions.sessions?.find((row) => row.id === props.snapshot.sessionId)?.accountNumber)
const git = useGitBranchStore()
const worktrees = useWorktreesStore()
const status = computed(() => nativeStatus(props.snapshot))
const current = computed(() =>
  props.snapshot.phase === 'active' ? props.snapshot.config : props.snapshot.lastRun?.config
)
const folder = computed(() => current.value?.cwd ?? props.cwd)
const branch = computed(() => {
  const tree = worktrees.worktrees.find((item) => item.path === folder.value)
  if (tree?.branch) return tree.branch
  if (folder.value && folder.value === environment.environment?.path) return git.branch
  return undefined
})

const references = computed(() => props.draft.references.map((item) => referenceName(item, messages.value)))
const count = computed(() => references.value.length + Number(!!props.draft.quote))
const ollama = computed(() => String(props.snapshot.providerId) === targets.ollama.instanceId)
</script>

<template>
  <div class="context-details">
    <dl class="facts">
      <dt><Folder :size="12" aria-hidden="true" />{{ t.cwd }}</dt>
      <dd dir="auto">{{ folder ?? t.unknown }}</dd>
      <dt><GitBranch :size="12" aria-hidden="true" />{{ t.branch }}</dt>
      <dd dir="auto">{{ branch ?? t.unknown }}</dd>
      <dt><Cpu :size="12" aria-hidden="true" />{{ t.provider }}</dt>
      <dd>{{ providerLabel({ kind: 'native', providerId: snapshot.providerId }, messages.providerSettings) }}</dd>
      <dt>{{ messages.providerSettings.account }}</dt>
      <dd>{{ account ?? t.unknown }}</dd>
      <dt><Activity :size="12" aria-hidden="true" />{{ t.phase }}</dt>
      <dd class="status-label" role="status" :class="statusClass(status)">
        <span class="status-dot" aria-hidden="true"></span>{{ messages.status.session[status] }}
      </dd>
    </dl>
    <section class="draft">
      <h2><Paperclip :size="12" aria-hidden="true" />{{ t.references }}</h2>
      <span class="count">{{ count || t.none }}</span>
      <ul v-if="count" tabindex="0" :aria-label="t.references">
        <li v-if="draft.quote" class="excerpt">
          <Quote :size="12" aria-hidden="true" />
          <span dir="auto">{{ draft.quote }}</span>
        </li>
        <li v-for="(label, index) in references" :key="index" dir="auto">{{ label }}</li>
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
