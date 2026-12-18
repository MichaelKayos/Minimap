<script setup lang="ts">
/**
 * „Änderungen“ in der Git-Leiste (git/06, git-integration/05): die Dateien im
 * Arbeitsordner. Eine laufende Operation steht als Wort darüber; Konflikte
 * zuerst, dann „Vorgemerkt“ und „Geändert“ getrennt (I17). Ein Klick öffnet
 * den Diff im Feld; ＋ und − an Dateien und Gruppen merken ganze Dateien vor
 * oder nehmen sie zurück (I10). Platz für Knöpfe am Kopf (`actions`).
 */
import { computed, shallowRef } from 'vue'
import type { FolderSession } from '../../../../shared/git/main-folder-sessions'
import type { GitDiffTarget } from '../../../../shared/git/git-bar'
import type { WorkingState } from '../../../../shared/git/working-changes'
import { useMessages } from '../../composables/use-i18n'
import { operationHeading, unresolved } from '../../git-bar/conflict-rules'
import { changeGroups } from '../../git-bar/file-rows'
import { stashOutcomeText } from '../../git-bar/stash-rows'
import { useGitDiscardStore } from '../../stores/git-discard'
import { useGitActionsStore } from '../../stores/git-actions'
import { useGitCheckoutStore } from '../../stores/git-checkout'
import { useGitStashesStore } from '../../stores/git-stashes'
import AppIcon from '../ui/AppIcon.vue'
import GitBarSection from './GitBarSection.vue'
import GitChangeGroup from './GitChangeGroup.vue'
import GitDiscardDialog from './GitDiscardDialog.vue'
import GitStashCreateDialog from './GitStashCreateDialog.vue'

const discard = useGitDiscardStore()
const props = defineProps<{ state: WorkingState; shownDiff: GitDiffTarget | undefined }>()
const emit = defineEmits<{ open: [target: GitDiffTarget] }>()

const t = useMessages()
const checkout = useGitCheckoutStore()
const actions = useGitActionsStore()
const stashes = useGitStashesStore()
const stashDialog = shallowRef<{ sessions: FolderSession[]; error?: string }>()
const hasUntracked = computed(() => props.state.changes.some((file) => file.change === 'untracked'))

async function openStashDialog(): Promise<void> {
  if (props.state.changes.length === 0 || actions.running) return
  const sessions = await actions.preflight({ kind: 'stash-push' })
  if (!sessions) return
  stashDialog.value = { sessions }
}

async function submitStash(message: string): Promise<void> {
  const result = await stashes.create(message)
  if (result.ok) {
    stashDialog.value = undefined
    return
  }
  if (stashDialog.value) {
    const word = stashOutcomeText(result.reason)
    stashDialog.value = {
      ...stashDialog.value,
      error: result.gitMessage ? `${word} — ${result.gitMessage}` : word
    }
  }
}
const groups = computed(() => changeGroups(props.state.changes))
const operation = computed(() => checkout.checkout?.operation ?? null)
const operationText = computed(() =>
  operation.value
    ? operationHeading(operation.value, unresolved(groups.value.conflicts.length, checkout.checkout?.conflicts))
    : undefined
)
const busy = computed(() => !!actions.running)
const changeCount = computed(() => (props.state.changes.length > 0 ? props.state.changes.length : undefined))
const stashDisabled = computed(() => props.state.changes.length === 0 || busy.value)
const showClean = computed(() => !operation.value && props.state.changes.length === 0)
/** `mode`: ＋ oder − an den Dateien und am Kopf der Gruppe (git-integration/05); Konflikte mit ＋ je Datei (I23). */
const lists = computed(() =>
  [
    {
      key: 'conflicts',
      caption: t.value.gitConflicts.groupTitle,
      rows: groups.value.conflicts,
      mode: 'stage' as const,
      groupActions: false,
      allowDiscard: false,
      resolve: true
    },
    {
      key: 'staged',
      caption: t.value.gitBar.changes.staged,
      rows: groups.value.staged,
      mode: 'unstage' as const,
      groupActions: true,
      allowDiscard: false,
      resolve: false
    },
    {
      key: 'unstaged',
      caption: t.value.gitBar.changes.unstaged,
      rows: groups.value.unstaged,
      mode: 'stage' as const,
      groupActions: true,
      allowDiscard: true,
      resolve: false
    }
  ].filter(({ rows }) => rows.length > 0)
)
</script>

<template>
  <GitBarSection section="changes" :title="t.gitBar.changes.title" :count="changeCount">
    <template #actions>
      <button
        type="button"
        class="icon-button"
        :disabled="stashDisabled"
        :aria-label="t.gitStashes.create.button"
        :title="t.gitStashes.create.button"
        @click="openStashDialog"
      >
        <AppIcon name="archive" />
      </button>
      <slot name="actions"></slot>
    </template>
    <div v-if="discard.receipt" class="recovery" role="status">
      <p v-for="group in ['saved', 'restored', 'remaining'] as const" :key="group">
        <template v-if="discard.receipt[group].length"
          >{{ t.gitDiscard[group] }} · {{ discard.receipt[group].join(', ') }}</template
        >
      </p>
      <p>{{ t.gitDiscard.recover }}</p>
      <code>{{ discard.receipt.folder }}</code>
      <button class="button small quiet" type="button" @click="discard.copyFolder()">{{ t.gitDiscard.copy }}</button>
      <button
        class="button small quiet"
        type="button"
        :aria-label="t.gitDiscard.close"
        @click="discard.receipt = undefined"
      >
        ×
      </button>
    </div>
    <p v-if="operationText" class="operation">{{ operationText }}</p>
    <p v-if="showClean" class="clean git-note">{{ t.gitBar.changes.clean }}</p>
    <GitChangeGroup
      v-for="list in lists"
      :key="list.key"
      :group-key="list.key"
      :caption="list.caption"
      :rows="list.rows"
      :mode="list.mode"
      :group-actions="list.groupActions"
      :allow-discard="list.allowDiscard"
      :resolve="list.resolve"
      :shown-diff="shownDiff"
      @open="emit('open', $event)"
    />
  </GitBarSection>
  <GitStashCreateDialog
    v-if="stashDialog"
    :changes-count="state.changes.length"
    :has-untracked="hasUntracked"
    :sessions="stashDialog.sessions"
    :busy="busy"
    :error="stashDialog.error"
    @close="stashDialog = undefined"
    @submit="submitStash"
  />
  <GitDiscardDialog />
</template>

<style scoped>
.recovery code {
  display: block;
  margin-block: 4px;
  user-select: text;
}
.recovery {
  overflow-wrap: anywhere;
  padding: 8px;
  max-height: 12rem;
  overflow: auto;
}
.operation {
  display: flex;
  align-items: center;
  min-height: 26px;
  margin: 0 8px 4px;
  padding: 0 8px;
  color: var(--amber);
  font-size: var(--text-s);
  font-weight: 600;
}
</style>
