<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import { usePrMessages } from '../../composables/use-pr-messages'
import { usePullRequestsStore } from '../../stores/pull-requests'
import type { PullRequest } from '../../../../shared/pull-requests'
import { validDependencies, type PrDependency } from '../../../../shared/pr-dependencies'
import { api } from '../../app/api'
import { active, dependencies } from '../../pull-requests/list'

const props = defineProps<{ pr: PullRequest }>()
const messages = usePrMessages()
const words = computed(() => messages.value.prDependencies)
const store = usePullRequestsStore()
const base = ref('')
const refs = ref('')
const options = ref<string[]>([])
const listId = useId()
const updated = ref(false)
const busy = computed(() => store.saving || store.loading)
const parent = computed(() => dependencies(store.items, props.pr).parent)
const suggested = computed(() => (parent.value?.merged ? parent.value.base : null))
const retarget = computed<PrDependency>(() => ({ op: 'retarget', base: base.value.trim() }))
const blockers = computed<PrDependency>(() => ({
  op: 'blockers',
  refs: refs.value
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
}))
const changed = computed(() => base.value.trim() && base.value.trim() !== props.pr.base)
const invalid = computed(() => changed.value && !validDependencies(props.pr, store.items, retarget.value))
const invalidRefs = computed(() => !validDependencies(props.pr, store.items, blockers.value))
const editable = computed(() => props.pr.local && active(props.pr))
const forbidBase = computed(() => busy.value || !changed.value || !!invalid.value)
const forbidRefs = computed(() => busy.value || invalidRefs.value || refs.value === props.pr.blockers.join('\n'))
const error = computed(() => invalid.value || invalidRefs.value)
watch(
  () => props.pr.id,
  () => {
    refs.value = props.pr.blockers.join('\n')
    base.value = props.pr.base ?? ''
    updated.value = false
  },
  { immediate: true }
)
async function branches() {
  try {
    const reply = await api.gitBar.branches()
    options.value = reply.ok ? reply.local.map((branch) => branch.name).filter((name) => name !== props.pr.branch) : []
  } catch {
    options.value = []
  }
}
async function apply(request: PrDependency) {
  updated.value = false
  if (await store.change({ kind: 'dependencies', id: props.pr.id, request })) {
    updated.value = true
    if (request.op === 'retarget') await store.inspect()
    else refs.value = props.pr.blockers.join('\n')
  }
}
</script>
<template>
  <details v-if="editable" @toggle="branches">
    <summary>{{ words.heading }}</summary>
    <p>{{ words.impact }}</p>
    <p v-if="pr.platform">{{ words.remote }}</p>
    <form v-else @submit.prevent="apply(retarget)" class="pr-row">
      <label>{{ words.base }} <input v-model="base" :list="listId" required maxlength="512" /></label>
      <datalist :id="listId"><option v-for="name in options" :key="name" :value="name" /></datalist>
      <button type="button" class="button quiet" v-if="suggested" @click="base = suggested">
        {{ words.merged }} → {{ suggested }}
      </button>
      <button class="button" :disabled="forbidBase">{{ words.change }}</button>
    </form>
    <form @submit.prevent="apply(blockers)">
      <label>{{ words.refs }}<textarea v-model="refs" rows="3" /></label>
      <button class="button" :disabled="forbidRefs">
        {{ words.apply }}
      </button>
    </form>
    <p v-if="error" class="pr-warning" role="alert">{{ words.invalid }}</p>
    <p v-else-if="updated" role="status">{{ words.updated }}</p>
  </details>
</template>
<style scoped>
summary {
  cursor: pointer;
}
textarea {
  display: block;
  width: 100%;
  margin: 6px 0;
}
form {
  margin: 12px 0;
}
</style>
