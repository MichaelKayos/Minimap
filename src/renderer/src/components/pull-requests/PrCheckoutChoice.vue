<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { useWorktreesStore } from '../../stores/worktrees'
import { usePullRequestsStore } from '../../stores/pull-requests'
import { usePrDraft } from '../../composables/use-pr-draft'
import { useEnvironmentStore } from '../../stores/environment'
const props = defineProps<{ contextId: string; draftKey: string; branches: string[] }>()
const draft = usePrDraft(() => props.draftKey)
const messages = useMessages()
const words = computed(() => messages.value.workContexts.prDraft)
const trees = useWorktreesStore()
const store = usePullRequestsStore()
const env = useEnvironmentStore()
const available = ref<string[]>([])
let request = 0
const candidates = computed(() =>
  available.value.filter(
    (branch) =>
      props.branches.includes(branch) && !store.items.some((p) => p.branch === branch && !p.closed && !p.merged)
  )
)
watch(
  () => props.contextId,
  async (id) => {
    const current = ++request
    available.value = []
    try {
      const [assignments, folders, branches] = await Promise.all([
        api.workContexts.assignments(),
        api.native.folders(),
        api.gitBar.branches()
      ])
      if (request !== current || !('value' in assignments) || !('value' in folders) || !branches.ok) return
      const here = branches.local.find((b) => b.current)?.name
      const matches = assignments.value.filter((link) => link.contextId === id && link.status === 'present')
      const free = matches.filter((link) => folders.value.some((folder) => folder.path === link.path && !folder.busy))
      available.value = free.flatMap((link) => {
        const branch =
          link.path === env.environment?.path ? here : trees.worktrees.find((t) => t.path === link.path)?.branch
        return branch ? [branch] : []
      })
    } catch {
      /* Ohne bestätigte Zuordnung gibt es nur die Neuanlage. */
    }
  },
  { immediate: true }
)
function choose(event: Event) {
  const field = event.currentTarget
  if (!(field instanceof HTMLSelectElement)) return
  draft.value.reuse = field.value || undefined
  draft.value.branch = field.value
}
</script>
<template>
  <label v-if="candidates.length || draft.reuse"
    >{{ words.checkout }}
    <select :value="draft.reuse ?? ''" @change="choose">
      <option value="">{{ words.newCheckout }}</option>
      <option v-for="name in candidates" :key="name" :value="name">{{ name }}</option>
    </select>
  </label>
</template>
