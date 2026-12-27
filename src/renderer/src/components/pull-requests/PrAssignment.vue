<script setup lang="ts">
import { usePrMessages } from '../../composables/use-pr-messages'
import { usePullRequestsStore } from '../../stores/pull-requests'
import { useWorkContextsStore } from '../../stores/work-contexts'
import { computed, ref, watch } from 'vue'
import type { PullRequest } from '../../../../shared/pull-requests'
const props = defineProps<{ pr: PullRequest }>()
const store = usePullRequestsStore()
const contexts = useWorkContextsStore()
const t = usePrMessages()
const m = computed(() => t.value.pullRequests)
const selected = ref('')
const context = computed(() => contexts.contexts.find((c) => c.id === props.pr.contextId))
const busy = computed(() => store.saving || store.loading)
watch(
  () => props.pr.contextId,
  (id) => {
    selected.value = id ?? ''
  },
  { immediate: true }
)
const destination = computed(() => contexts.contexts.find((c) => c.id === selected.value)?.title ?? m.value.notAssigned)
</script>
<template>
  <div class="pr-row">
    <label
      >{{ m.context }}
      <select v-model="selected">
        <option value="">{{ m.notAssigned }}</option>
        <option v-if="pr.contextId && !context" :value="pr.contextId">{{ pr.contextId }}</option>
        <option v-for="c in contexts.contexts" :key="c.id" :value="c.id">{{ c.title }}</option>
      </select>
    </label>
    <button
      class="button"
      :disabled="busy || selected === (pr.contextId ?? '')"
      @click="store.change({ kind: 'assign', id: pr.id, contextId: selected || null })"
    >
      {{ m.assign }}
    </button>
    <p v-if="selected !== (pr.contextId ?? '')">
      {{ context?.title || pr.contextId || m.notAssigned }} → {{ destination }} · {{ m.assignmentEffect }}
    </p>
  </div>
</template>
