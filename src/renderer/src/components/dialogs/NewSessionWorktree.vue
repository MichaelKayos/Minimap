<script setup lang="ts">
import { computed } from 'vue'
import type { WorktreeForm } from '../../../../shared/new-session'
import { useMessages } from '../../composables/use-i18n'
import {
  NEW_WORKTREE,
  NO_WORKTREE,
  dirtyWarning,
  worktreeField,
  type WorktreeChoice
} from '../../sessions/worktree-choice'
import { useWorkflowStateStore } from '../../stores/workflow-state'
import { useSessionsStore } from '../../stores/sessions'
import { useWorktreesStore } from '../../stores/worktrees'

/**
 * Das Feld „Worktree“ im Dialog „Neue Session“ (worktree-management/04): kein,
 * ein neuer oder ein vorhandener Worktree; für einen neuen Basis, Branch und
 * Ort. Ohne Git aus, mit dem Grund als Wort. `info` kommt vom Hauptprozess, die
 * vorhandenen Worktrees kennt das Fenster schon.
 */
const worktreeChoice = defineModel<WorktreeChoice>('choice', { required: true })
const worktreeBase = defineModel<string>('base', { required: true })
const props = defineProps<{ info: WorktreeForm | undefined }>()

const t = useMessages()
const worktrees = useWorktreesStore()
const workflow = useWorkflowStateStore()
const sessions = useSessionsStore()
const field = computed(() =>
  worktreeField(props.info, worktrees.worktrees, workflow.ticketProgressOf, sessions.sessions ?? [])
)
const warnDirty = computed(() => dirtyWarning(worktreeChoice.value, props.info))
const newWorktree = computed(() => (worktreeChoice.value === NEW_WORKTREE ? props.info?.names : undefined))
</script>

<template>
  <label class="field">
    <span class="caption">{{ t.sessionDialogs.newSession.worktree.label }}</span>
    <select
      v-model="worktreeChoice"
      class="worktree-choice"
      :disabled="!info || !!field.unavailable"
      :aria-describedby="warnDirty ? 'worktree-dirty' : undefined"
    >
      <option v-if="field.unavailable" :value="NO_WORKTREE">{{ field.unavailable }}</option>
      <template v-else>
        <option :value="NO_WORKTREE">{{ field.none }}</option>
        <option :value="NEW_WORKTREE" :disabled="!field.canCreate">
          {{ t.sessionDialogs.newSession.worktree.new }}
        </option>
        <optgroup v-if="field.existing.length" :label="t.sessionDialogs.newSession.worktree.existing">
          <option v-for="option in field.existing" :key="option.value" :value="option.value">
            {{ option.label }}
          </option>
        </optgroup>
      </template>
    </select>
    <small v-if="warnDirty" id="worktree-dirty" class="error worktree-dirty">
      {{ t.sessionDialogs.newSession.worktree.dirty }}
    </small>
  </label>

  <template v-if="newWorktree && info">
    <label class="field">
      <span class="caption">{{ t.sessionDialogs.newSession.worktree.base }}</span>
      <select v-model="worktreeBase" class="worktree-base">
        <option v-for="base in info.bases" :key="base" :value="base">{{ base }}</option>
      </select>
    </label>
    <label class="field">
      <span class="caption">{{ t.sessionDialogs.newSession.worktree.branch }}</span>
      <input
        type="text"
        class="worktree-branch"
        :value="newWorktree.branch"
        readonly
        aria-describedby="worktree-path"
      />
      <small id="worktree-path" class="path worktree-path">{{ newWorktree.path }}</small>
    </label>
  </template>
</template>

<style scoped>
/* Hinweis, Ort und Fehler wie in jedem Formular: `form-dialog` in styles/forms.css. */
.worktree-dirty {
  font-weight: 600;
}

/* Der Branch in Mono, wie der Ort darunter und im Reiter „Worktrees“. */
.worktree-branch {
  font-family: var(--mono);
}

select,
input[type='text'] {
  width: 100%;
}
</style>
