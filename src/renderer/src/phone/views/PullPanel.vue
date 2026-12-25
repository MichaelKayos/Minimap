<script setup lang="ts">
/** Der Inhalt eines Reiters am Pull Request, sobald seine Einzelheiten geladen sind. */
import type { RemotePullView } from '../../../../shared/remote/pulls'
import type { PullTab } from '../route'
import PullChanges from './PullChanges.vue'
import PullChecks from './PullChecks.vue'
import PullDiscussion from './PullDiscussion.vue'
import PullOverview from './PullOverview.vue'

defineProps<{ tab: PullTab; view: RemotePullView['view']; project: string }>()
</script>

<template>
  <PullOverview v-if="tab === 'overview'" :view="view" :project="project" />
  <PullChanges v-else-if="tab === 'changes'" :files="view.files" />
  <PullChecks v-else-if="tab === 'checks'" :checks="view.checks" />
  <PullDiscussion v-else :comments="view.comments" />
</template>
