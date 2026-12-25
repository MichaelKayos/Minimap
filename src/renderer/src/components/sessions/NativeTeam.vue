<script setup lang="ts">
import { computed, ref, onMounted } from 'vue'
import { X, RefreshCw } from '@lucide/vue'
import type { NativeSnapshot } from '../../../../shared/sessions/native-session'
import type { ChangeQuery } from '../../../../shared/sessions/native-changes'
import type { TeamMember, TeamState } from '../../../../shared/sessions/native-team'
import type { SessionId } from '../../../../shared/brands'
import { MAX_PROMPT } from '../../../../shared/contract/values'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { useInterval } from '../../composables/use-dom-event'
import { useNativeChatStore, type Draft } from '../../stores/native-chat'
import { useSessionPanesStore } from '../../stores/session-panes'
import { useNativeReviews } from '../../stores/native-reviews'
import NativeTeamLaunch from './NativeTeamLaunch.vue'
import NativeTeamMember from './NativeTeamMember.vue'
import ModalDialog from '../ui/ModalDialog.vue'
const props = defineProps<{
  docked?: boolean
  snapshot: NativeSnapshot
  draft?: Draft
  title?: string
  cwd?: string | undefined
  disabled: boolean
  review?: ChangeQuery | undefined
}>()
const emit = defineEmits<{ close: []; navigate: [] }>()
const words = useMessages()
const t = computed(() => words.value.nativeTeam)
const reviews = useNativeReviews()
const sessionPanes = useSessionPanesStore()
const draft = props.draft ?? useNativeChatStore().draftFor(props.snapshot.sessionId)
const state = ref<TeamState>()
const busy = ref(false)
const sending = ref(false)
const locked = computed(() => busy.value || sending.value || props.disabled)
const inactive = computed(() => locked.value || props.snapshot.phase === 'ended')
const error = ref<string>()
const notice = ref<string>()
const members = computed(() => state.value?.members ?? [])
const label = computed(() => (props.review ? t.value.review : t.value.title))
let generation = 0
async function refresh() {
  const mine = ++generation
  const result = await api.native.team(props.snapshot.sessionId).catch(() => undefined)
  if (mine !== generation) return
  if (!result || 'reason' in result) {
    error.value = t.value.error
    return
  }
  state.value = result.value
}
async function open(id: SessionId) {
  if (locked.value) return
  busy.value = true
  try {
    const list = await api.native.overview()
    const row = list.sessions.find((item) => item.id === id)
    if (!row) {
      error.value = t.value.error
      return
    }
    await sessionPanes.openSession(row)
    emit('navigate')
    emit('close')
  } catch {
    error.value = t.value.error
  } finally {
    busy.value = false
  }
}
function parent() {
  if (state.value?.parent) void open(state.value.parent)
}
async function stop(member: TeamMember) {
  if (locked.value || !member.runId) return
  busy.value = true
  try {
    const result = await reviews.stopTask({ sessionId: member.sessionId, runId: member.runId })
    if ('reason' in result) error.value = t.value.error
    await refresh()
  } catch {
    error.value = t.value.error
  } finally {
    busy.value = false
  }
}
function collect(member: TeamMember, parts: string[]) {
  if (inactive.value) return
  const content = parts.map((text) => text.replace(/^/gm, '> ')).join('\n\n')
  const text = [draft.text, member.title + ' · ' + member.providerId, content].filter(Boolean).join('\n\n')
  if (text.length > MAX_PROMPT) {
    error.value = t.value.oversized
    return
  }
  draft.text = text
  error.value = undefined
  notice.value = t.value.collected + ' · ' + member.title
}
function changed() {
  error.value = undefined
  void refresh()
}
onMounted(refresh)
useInterval(
  () => void refresh(),
  2000,
  () => !locked.value && members.value.some((item) => !!item.runId)
)
</script>
<template>
  <ModalDialog
    :docked="docked"
    class="modal-dialog team"
    :aria-label="label"
    :busy="busy || sending"
    return-focus
    @close="emit('close')"
  >
    <div class="dialog-heading">
      <div class="name">
        <h1>{{ label }}</h1>
        <p class="subtitle truncate">{{ title ?? cwd }}</p>
      </div>
      <button
        type="button"
        class="icon-button"
        :aria-label="words.nativeChat.review.refresh"
        :disabled="locked"
        @click="changed"
      >
        <RefreshCw :size="15" aria-hidden="true" />
      </button>
      <button
        type="button"
        class="icon-button close"
        :aria-label="t.close"
        :disabled="busy || sending"
        @click="emit('close')"
      >
        <X :size="15" aria-hidden="true" />
      </button>
    </div>
    <div class="team-body">
      <NativeTeamLaunch
        :snapshot="snapshot"
        :cwd="cwd"
        :disabled="locked"
        :review="review"
        @changed="changed"
        @sending="sending = $event"
      />
      <section class="tasks" :aria-label="t.tasks">
        <div class="summary">
          <strong>{{ t.tasks }} ({{ members.length }})</strong>
          <button v-if="state?.parent" type="button" class="button quiet" @click="parent">{{ t.back }}</button>
          <p v-if="!members.length">{{ t.empty }}</p>
        </div>
        <p v-if="error" role="alert">{{ error }}</p>
        <p v-if="notice" role="status">{{ notice }}</p>
        <NativeTeamMember
          v-for="item in members"
          :key="item.sessionId"
          :member="item"
          :disabled="inactive"
          @open="open(item.sessionId)"
          @stop="stop(item)"
          @pick="collect(item, $event)"
        />
      </section>
    </div>
  </ModalDialog>
</template>
<style scoped>
.team[open] {
  width: min(920px, calc(100vw - 24px));
  font-size: var(--text-m);
  overflow: auto;
}
.name {
  margin-right: auto;
  min-width: 0;
}
.team-body {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.tasks {
  background: var(--sidebar);
  border-left: 1px solid var(--line);
  min-width: 0;
}
.summary {
  padding: 14px 12px;
  border-bottom: 1px solid var(--line);
}
.summary strong {
  font-size: var(--text-base);
}
.summary p {
  margin: 8px 0 0;
  color: var(--muted);
}
[role='alert'],
[role='status'] {
  padding: 6px 12px;
  margin: 0;
  color: var(--amber);
}
[role='status'] {
  color: var(--green);
}
@media (max-width: 720px) {
  .team-body {
    display: block;
  }
  .tasks {
    border-left: 0;
    border-top: 1px solid var(--line);
  }
}
</style>
