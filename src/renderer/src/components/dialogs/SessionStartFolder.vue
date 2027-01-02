<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import type { DirectStart } from '../../composables/use-direct-start'
import { isCallRefusal } from '../../../../shared/cli-calls/types'
import type { FolderList, WorktreeForm } from '../../../../shared/new-session'
import type { WorktreeChoice } from '../../sessions/worktree-choice'
import { useMessages } from '../../composables/use-i18n'
import FolderSearch from '../search/FolderSearch.vue'
import NewSessionWorktree from './NewSessionWorktree.vue'
const props = defineProps<{
  folders: FolderList | undefined
  environmentName: string
  info: WorktreeForm | undefined
  direct: boolean
  directFolder?: string | undefined
  linked: boolean
  failure: Extract<DirectStart, { reason: unknown }>['reason'] | undefined
}>()
const folder = defineModel<string>({ required: true })
const choice = defineModel<WorktreeChoice>('choice', { required: true })
const base = defineModel<string>('base', { required: true })
const search = useTemplateRef('search')
const t = useMessages()
const failureText = computed(() =>
  isCallRefusal(props.failure) ? t.value.failures.refusals[props.failure] : t.value.providerSettings.directFailed
)
defineExpose({ settle: () => search.value?.settle() })
</script>
<template>
  <hr class="divider" />
  <h2>{{ t.sessionDialogs.newSession.native.options }}</h2>
  <div class="field">
    <span class="caption">{{ t.sessionDialogs.newSession.folder }}</span>
    <FolderSearch ref="search" v-model="folder" :list="folders" :environment-name="environmentName" />
    <template v-if="direct">
      <small v-if="directFolder">{{ directFolder }}</small>
      <small>{{ t.providerSettings.terminalLogin }}</small>
      <span v-if="linked" role="alert">{{ t.providerSettings.linkUnsupported }}</span>
      <span v-if="failure" role="alert">{{ failureText }}</span>
    </template>
  </div>
  <NewSessionWorktree v-if="!direct" v-model:choice="choice" v-model:base="base" :info="info" />
</template>
<style scoped>
.divider {
  width: 100%;
  margin: 3px 0;
  border: 0;
  border-top: 1px solid var(--line);
}
</style>
