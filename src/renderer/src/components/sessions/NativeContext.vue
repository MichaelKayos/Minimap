<script setup lang="ts">
import { computed, ref } from 'vue'
import { nativeStatus, type NativeSnapshot } from '../../../../shared/sessions/native-session'
import type { NativeDraft } from '../../../../shared/contract/native'
import type { Draft } from '../../stores/native-chat'
import { useMessages } from '../../composables/use-i18n'
import { useWorktreesStore } from '../../stores/worktrees'
import { useEnvironmentStore } from '../../stores/environment'
import { useGitBranchStore } from '../../stores/git-branch'
import { referenceLabel } from '../../sessions/native-options'
import ModalDialog from '../ui/ModalDialog.vue'

const props = defineProps<{ snapshot: NativeSnapshot; draft: Draft; cwd?: string | undefined }>()
const messages = useMessages()
const t = computed(() => messages.value.nativeOptions)
const open = ref(false)
const environment = useEnvironmentStore()
const git = useGitBranchStore()
const worktrees = useWorktreesStore()
const current = computed(() =>
  props.snapshot.phase === 'active' ? props.snapshot.config : props.snapshot.lastRun?.config
)
const folder = computed(() => current.value?.cwd ?? props.cwd)
const branch = computed(
  () =>
    worktrees.worktrees.find((item) => item.path === folder.value)?.branch ??
    (folder.value && folder.value === environment.environment?.path ? git.branch : null)
)
function summary(config: NativeDraft['options'] | undefined | null) {
  if (!config) return t.value.unknown
  return [config.model, config.effort ?? t.value.unknown, t.value.profiles[config.profile]].join(' · ')
}
</script>
<template>
  <button type="button" class="button quiet context" aria-haspopup="dialog" @click="open = true">
    {{ t.context }}
  </button>
  <ModalDialog
    v-if="open"
    class="modal-dialog context-dialog"
    return-focus
    :aria-label="t.context"
    @close="open = false"
  >
    <h1>{{ t.context }}</h1>
    <dl>
      <dt>{{ t.cwd }}</dt>
      <dd>{{ folder ?? t.unknown }}</dd>
      <dt>{{ t.branch }}</dt>
      <dd>{{ branch ?? t.unknown }}</dd>
      <dt>{{ t.provider }}</dt>
      <dd>{{ snapshot.providerId }}</dd>
      <dt>{{ t.phase }}</dt>
      <dd role="status">{{ messages.status.session[nativeStatus(snapshot)] }}</dd>
      <dt>{{ snapshot.phase === 'active' ? t.current : t.previous }}</dt>
      <dd>{{ summary(current) }}</dd>
      <dt>{{ t.next }}</dt>
      <dd>{{ summary(draft.options) }}</dd>
    </dl>
    <h2>{{ t.references }}</h2>
    <p v-if="draft.quote">{{ draft.quote }}</p>
    <p v-for="(item, index) in draft.references" :key="index">{{ referenceLabel(item) }}</p>
    <p v-if="!draft.quote && !draft.references.length">{{ t.none }}</p>
    <button type="button" class="button close" @click="open = false">{{ t.close }}</button>
  </ModalDialog>
</template>
<style scoped>
.context {
  font-size: var(--text-m);
  padding: 3px 6px;
  min-height: 28px;
}
.context-dialog[open] {
  display: grid;
  gap: 12px;
  padding: 20px;
  width: min(528px, calc(100vw - 32px));
  overflow: auto;
  overflow-wrap: anywhere;
}
h1,
h2,
p,
dd,
dl {
  margin: 0;
}
h1 {
  font-size: var(--text-l);
}
h2 {
  font-size: var(--text-m);
}
dl {
  display: grid;
  grid-template-columns: minmax(0, 9rem) minmax(0, 1fr);
  gap: 8px 14px;
}
dt,
p {
  color: var(--muted);
}
.close {
  justify-self: end;
}
@media (max-width: 420px) {
  dl {
    grid-template-columns: minmax(0, 1fr);
    gap: 4px;
  }
  dd {
    margin-bottom: 6px;
  }
}
</style>
