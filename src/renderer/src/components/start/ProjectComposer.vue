<script setup lang="ts">
import { computed, onScopeDispose, onMounted, ref, useTemplateRef } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { providerName } from '../../sessions/session-identity'
import { NO_WORKTREE } from '../../sessions/worktree-choice'
import { useProviderSettingsStore } from '../../stores/provider-settings'
import { useDialogsStore } from '../../stores/dialogs'
import { useNewSessionStore } from '../../stores/new-session'
import { useComposerDraftsStore } from '../../stores/composer-drafts'
import SessionComposer from './SessionComposer.vue'
import ComposerFolder from './ComposerFolder.vue'
import NativeProviderMark from '../sessions/NativeProviderMark.vue'

const props = defineProps<{ project: { name: string; path: string } }>()
const t = useMessages()
const providers = useProviderSettingsStore()
const sessions = useNewSessionStore()
const dialogs = useDialogsStore()
let active = true
onScopeDispose(() => {
  active = false
})
const drafts = useComposerDraftsStore()
const folder = useTemplateRef<InstanceType<typeof ComposerFolder>>('folder')
const loading = ref(true)
const selected = ref('')
const attempt = ref(0)
const choices = computed(() =>
  providers.choices.filter(
    (item) => item.kind === 'native' && providers.current && !providers.current.disabled.includes(item.instanceId)
  )
)
const target = computed(() => choices.value.find((item) => item.instanceId === selected.value) ?? choices.value[0])
const starting = computed(() => loading.value || drafts.pending.has(props.project.path))
const busy = computed(() => starting.value || !!folder.value?.locked)
const providerId = computed({
  get: () => target.value?.instanceId,
  set: (value: string | undefined) => {
    selected.value = value ?? ''
  }
})
onMounted(async () => {
  try {
    await providers.load()
    if (providers.preferred?.kind === 'native') selected.value = providers.preferred.instanceId
  } catch {
    providers.current = undefined
  } finally {
    loading.value = false
  }
})
function options() {
  if (busy.value) return
  const path = props.project.path
  const prompt = drafts.read(path)
  sessions.openDialog({
    name: '',
    prompt,
    onAccepted: () => drafts.clear(path, prompt),
    target: target.value,
    worktree: folder.value?.worktree ?? NO_WORKTREE
  })
}
function canReveal() {
  return active && !dialogs.open && !dialogs.question
}
async function submit(prompt: string) {
  if (starting.value) return
  const agent = folder.value
  const selectedTarget = target.value
  if (!selectedTarget || !agent?.canStart) return options()
  const path = props.project.path
  drafts.pending.add(path)
  try {
    const session = await agent.start('', prompt)
    // Der erste Auftrag kann angenommen sein, auch wenn die Übersicht danach ausfällt.
    if (agent.accepted) drafts.clear(path, prompt)
    if (!session) return
    void providers.remember(selectedTarget)
    attempt.value++
    if (canReveal()) sessions.showAgent(session)
  } finally {
    drafts.pending.delete(path)
  }
}
</script>
<template>
  <SessionComposer :project="project" :busy="busy" :action="t.composer.start" @start="submit">
    <span class="project" :title="project.path">{{ project.name }}</span>
    <template v-if="target && !loading">
      <NativeProviderMark :provider="target.instanceId" />
      <select class="provider" :aria-label="t.composer.provider" :disabled="busy" v-model="providerId">
        <option v-for="item in choices" :key="item.instanceId" :value="item.instanceId">
          {{ providerName(item.instanceId, t.providerSettings) }} · {{ t.providerSettings.native }}
        </option>
      </select>
      <ComposerFolder
        :key="project.path + ':' + target.instanceId + ':' + attempt"
        ref="folder"
        :instance-id="target.instanceId"
        :project-path="project.path"
      />
    </template>
    <button v-if="folder?.accepted" type="button" class="button quiet reopen" :disabled="starting" @click="submit('')">
      {{ t.sessionDialogs.newSession.native.openSession }}
    </button>
    <button v-else type="button" class="button quiet options" :disabled="busy" @click="options">
      {{ t.composer.options }}
    </button>
  </SessionComposer>
</template>
<style scoped>
.project,
.provider {
  max-width: min(170px, 100%);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.project {
  color: var(--muted);
  font-size: var(--text-m);
}
</style>
