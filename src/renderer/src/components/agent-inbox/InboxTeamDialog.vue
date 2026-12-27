<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useFullConfirmation } from '../../composables/use-full-confirmation'
import { useInboxProfileMessages } from '../../composables/use-inbox-profile-messages'
import { useInboxStore } from '../../stores/inbox'
import {
  changed,
  contact,
  contactsOf,
  deadEnds,
  newTeam,
  teamCommand,
  teamConfirmsSave,
  teams,
  type TeamName,
  type Member
} from '../../agent-inbox/team'
import { profileProblem } from '../../agent-inbox/profiles'
import type { InboxProfileWrite } from '../../../../shared/agent-inbox/profile-edit'
import type { InboxDiagnostic } from '../../../../shared/agent-inbox/model'
import AppIcon from '../ui/AppIcon.vue'
import ModalDialog from '../ui/ModalDialog.vue'
import InboxTeamActions from './InboxTeamActions.vue'
import InboxTeamReview from './InboxTeamReview.vue'
import InboxTeamMember from './InboxTeamMember.vue'

const props = defineProps<{ mode: 'team' | 'matrix' }>()
const emit = defineEmits<{ close: [] }>()
const store = useInboxStore()
const t = useInboxProfileMessages()
const words = computed(() => t.value.inboxProfile)
const team = ref<TeamName>('review')
const matrix = props.mode === 'matrix'
const members = ref<Member[]>([])
const pending = ref(false)
const warning = ref<InboxDiagnostic['reason']>()
const prepared = ref<InboxProfileWrite[]>([])
const reviewing = computed(() => prepared.value.length > 0)
/** „Übernehmen“ mit `full` wartet an Ort und Stelle auf „Bestätigen“, bei jedem Übernehmen (cli-aufrufe/41). */
const full = useFullConfirmation((_: true) => apply(true))
const saved = ref(new Set<string>())
const selected = computed(() => members.value.filter((m) => m.chosen))
const changes = computed(() => selected.value.filter((row) => !locked(row) && changed(row)))
const targets = computed(() => {
  const map = new Map(store.profiles.map((p) => ['agent:' + p.id, p.name]))
  for (const row of selected.value) map.set('agent:' + row.id, row.fields.name)
  map.set('human:owner', t.value.inbox.owner)
  return [...map.entries()].map(([id, name]) => ({ id, name }))
})
const blocked = computed(() => {
  const nodes = new Map(store.profiles.map((p) => [p.id, p.allowedTargets]))
  for (const row of selected.value) nodes.set(row.id, contactsOf(row, members.value))
  return deadEnds([...nodes].map(([id, targets]) => ({ id, targets })))
})
function locked(row: Member) {
  return (!matrix && !!row.existing) || saved.value.has(row.id)
}
function rebuild() {
  members.value = matrix ? store.profiles.map(contact) : newTeam(team.value, words.value.presets, store.profiles)
  warning.value = undefined
  prepared.value = []
  full.cancel()
}
watch(team, rebuild, { immediate: true })
watch(
  () => store.profiles,
  () => {
    if (matrix && !members.value.length) rebuild()
  }
)

async function prepare(
  row: Member
): Promise<{ command: InboxProfileWrite; reason?: never } | { reason: InboxDiagnostic['reason']; command?: never }> {
  let version: string | undefined
  if (row.existing) {
    const current = await store.openProfile(row.id)
    if ('reason' in current) return current
    if (!current.profile || JSON.stringify(current.profile) !== JSON.stringify(row.existing))
      return { reason: 'changed' } as const
    version = current.version
  }
  const command = teamCommand(row, members.value, version)
  const preview = await store.previewProfile(command)
  if ('reason' in preview) return preview
  return { command: { ...command, approval: preview.approval } }
}
async function inspect() {
  if (pending.value || !changes.value.length) return
  warning.value = undefined
  pending.value = true
  const checked: InboxProfileWrite[] = []
  for (const row of changes.value) {
    const result = await prepare(row)
    if (result.command) checked.push(result.command)
    else {
      warning.value = result.reason
      break
    }
  }
  if (!warning.value) prepared.value = checked
  pending.value = false
}
async function apply(confirmed = false) {
  if (pending.value || !reviewing.value) return
  if (full.ask(!confirmed && teamConfirmsSave(prepared.value) ? true : undefined)) return
  pending.value = true
  for (const command of prepared.value) {
    const result = await store.saveProfile(command)
    if ('reason' in result) {
      warning.value = result.reason
      break
    }
    saved.value.add(result.id)
  }
  pending.value = false
  prepared.value = []
  if (!warning.value) emit('close')
}
function back() {
  if (full.cancel()) return
  if (reviewing.value) prepared.value = []
  else emit('close')
}
const title = computed(() =>
  reviewing.value ? words.value.reviewTeam : matrix ? words.value.matrix : words.value.newTeam
)
const teamLocked = computed(() => pending.value || !!saved.value.size)
const canReview = computed(
  () => !pending.value && changes.value.length > 0 && changes.value.every((m) => m.fields.name.trim())
)
</script>
<template>
  <ModalDialog
    class="modal-dialog team-dialog"
    aria-labelledby="team-title"
    :busy="pending"
    return-focus
    @close="emit('close')"
  >
    <header class="dialog-heading">
      <h1 id="team-title">{{ title }}</h1>
      <button class="button quiet close" :disabled="pending" :aria-label="words.close" @click="emit('close')">
        <AppIcon name="close" />
      </button>
    </header>
    <div class="body">
      <InboxTeamReview v-if="reviewing" :prepared="prepared" />
      <template v-else>
        <label v-if="!matrix" class="field"
          >{{ words.template }}
          <select v-model="team" name="team" :disabled="teamLocked">
            <option v-for="(_, name) in teams" :key="name" :value="name">{{ words.teams[name] }}</option>
          </select>
        </label>

        <InboxTeamMember
          v-for="(row, index) in members"
          :key="team + row.id"
          :model-value="row"
          @update:model-value="members[index] = $event"
          :matrix="matrix"
          :expanded="index === 0 && !matrix"
          :disabled="pending || locked(row)"
          :locked="locked(row)"
          :saved="saved.has(row.id)"
          :count="contactsOf(row, members).length"
          :blocked="blocked.has(row.id)"
          :targets="targets"
        />
      </template>
      <p v-if="!members.length">{{ t.inbox.noMatches }}</p>
      <p v-if="warning" role="alert">{{ profileProblem(warning, t) }}</p>
    </div>
    <InboxTeamActions
      :pending="pending"
      :reviewing="reviewing"
      :full-pending="full.pending.value"
      :can-review="canReview"
      @back="back"
      @review="inspect"
      @apply="apply()"
      @confirm-full="full.confirm()"
    />
  </ModalDialog>
</template>
<style scoped>
.team-dialog {
  padding: 0;
  width: min(540px, calc(100vw - 24px));
  max-height: calc(100vh - 32px);
  overflow: hidden;
}
.team-dialog[open] {
  display: flex;
  flex-direction: column;
}
header,
footer {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  padding: 14px 20px;
  justify-content: space-between;
}
footer {
  justify-content: flex-end;
  border-top: 1px solid var(--line);
}
h1 {
  font-size: var(--text-l);
  margin: 0;
}
.body {
  padding: 8px 20px;
  overflow: auto;
  background: var(--base);
  overscroll-behavior: contain;
}
section {
  padding: 10px 0;
  overflow-wrap: anywhere;
}
section + section {
  border-top: 1px solid var(--line);
}
.body :deep(.field) {
  display: grid;
  gap: 6px;
  margin-block: 8px;
}
.body :deep(input[type='text']),
.body :deep(textarea),
.body :deep(select) {
  width: 100%;
  padding-block: 8px;
  background-color: var(--inset);
  color: var(--text);
  border: 1px solid var(--field-line);
  border-radius: var(--radius-m);
  font: inherit;
}
.body :deep(.warning) {
  color: var(--amber);
  margin-left: 8px;
}
</style>
