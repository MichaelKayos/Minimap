<script setup lang="ts">
/**
 * Dialog „Neuer Branch“ (git-integration/11): legt einen neuen Branch am
 * aktuellen Commit an (`git switch -c`) und wechselt dorthin.
 */
import { computed, ref, useId } from 'vue'
import type { WorkingState } from '../../../../shared/git/working-changes'
import { useMessages } from '../../composables/use-i18n'
import { branchOutcomeText, isValidNewBranchName } from '../../git-bar/branch-rules'
import { shortHash } from '../../git-bar/commit-labels'
import { useGitActionsStore } from '../../stores/git-actions'
import { useGitBranchesStore } from '../../stores/git-branches'
import ModalDialog from '../ui/ModalDialog.vue'
import GitDialogHeader from './GitDialogHeader.vue'

const props = defineProps<{ state: WorkingState }>()

const t = useMessages()
const branches = useGitBranchesStore()
const actions = useGitActionsStore()
const titleId = useId()
const inputId = useId()
const name = ref('')

const trimmed = computed(() => name.value.trim())
const valid = computed(() => isValidNewBranchName(name.value))
const showInvalid = computed(() => trimmed.value.length > 0 && !valid.value)
const busy = computed(() => !!actions.running)
const fromText = computed(() => {
  const base = props.state.branch ?? 'HEAD'
  return props.state.head ? `${base} · ${shortHash(props.state.head)}` : base
})

async function submit(): Promise<void> {
  if (!valid.value || busy.value) return
  await branches.createBranch(name.value)
}
</script>

<template>
  <ModalDialog
    v-slot="{ close }"
    class="modal-dialog form-dialog new-branch-dialog"
    role="dialog"
    :aria-labelledby="titleId"
    return-focus
    @close="branches.closeNewBranch()"
  >
    <GitDialogHeader :title-id="titleId" :title="t.gitBranches.create.title" @close="close" />
    <form @submit.prevent="submit">
      <div class="fields">
        <p class="fact">
          <span class="fact-label">{{ t.gitBranches.create.from }}</span>
          <span class="mono">{{ fromText }}</span>
        </p>
        <label class="field" :for="inputId">
          <span class="caption">{{ t.gitBranches.create.nameLabel }}</span>
          <input
            :id="inputId"
            v-model="name"
            type="text"
            class="name-input git-mono-input"
            :placeholder="t.gitBranches.create.namePlaceholder"
            spellcheck="false"
            autofocus
          />
        </label>
        <p v-if="showInvalid" class="hint-error git-failure" role="status">{{ t.gitBranches.create.invalidName }}</p>
        <p v-if="branches.outcome" class="hint-error git-failure" role="status">
          {{ branchOutcomeText(branches.outcome.reason) }}
          <span v-if="branches.outcome.gitMessage" class="detail mono">{{ branches.outcome.gitMessage }}</span>
        </p>
      </div>
      <div class="actions">
        <button type="button" class="button quiet" @click="close">{{ t.sessionDialogs.cancel }} <kbd>Esc</kbd></button>
        <button type="submit" class="button primary" :disabled="!valid || busy">
          {{ busy ? t.gitBranches.create.running : t.gitBranches.create.submit }}
        </button>
      </div>
    </form>
  </ModalDialog>
</template>

<style scoped>
.new-branch-dialog {
  width: min(440px, calc(100vw - 24px));
}

.fields {
  display: grid;
  gap: 10px;
  padding: 12px 16px 14px;
}

.fact {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
}

.fact-label {
  font-weight: 600;
}

.mono {
  font-family: var(--mono);
}

.detail {
  display: block;
  margin-top: 2px;
  color: var(--muted);
  overflow-wrap: anywhere;
}
</style>
