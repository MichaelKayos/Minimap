<script setup lang="ts">
import { usePrMessages } from '../../composables/use-pr-messages'
import { usePullRequestsStore } from '../../stores/pull-requests'
import { active, nameOf, dependencies } from '../../pull-requests/list'
import PrDependencies from './PrDependencies.vue'
import PrIntegration from './PrIntegration.vue'
import { computed } from 'vue'
import { githubOf } from '../../../../shared/pr-platform'
import type { PullRequest } from '../../../../shared/pull-requests'
import PrDescription from './PrDescription.vue'
import PrAssignment from './PrAssignment.vue'
import PrClaim from './PrClaim.vue'
import PrFastlane from './PrFastlane.vue'
const props = defineProps<{ pr: PullRequest }>()
const store = usePullRequestsStore()
const t = usePrMessages()
const m = computed(() => t.value.pullRequests)
const github = computed(() => githubOf(props.pr))
const stack = computed(() => dependencies(store.items, props.pr))
</script>
<template>
  <section>
    <PrDescription :pr="pr" />
    <p v-if="pr.blockers.length" class="pr-warning">{{ m.blocked }} · {{ pr.blockers.join(', ') }}</p>
    <p v-if="stack.ambiguous" class="pr-warning">{{ m.cycle }}</p>
    <button class="button quiet" v-if="stack.parent" @click="store.open(stack.parent.id)">
      {{ m.parent }} · {{ nameOf(stack.parent) }}
    </button>
    <details v-if="stack.children.length">
      <summary>{{ m.children }} · {{ stack.children.length }}</summary>
      <button class="pr-entry" v-for="p in stack.children" :key="p.id" @click="store.open(p.id)">
        {{ nameOf(p) }}
      </button>
    </details>
    <PrAssignment v-if="active(pr)" :pr="pr" />
    <PrFastlane v-if="github && active(pr)" :id="pr.id" :github="github" />
    <PrClaim v-if="github" :github="github" />
    <PrDependencies v-if="pr.local && active(pr)" :pr="pr" />
    <PrIntegration :pr="pr" />
  </section>
</template>
