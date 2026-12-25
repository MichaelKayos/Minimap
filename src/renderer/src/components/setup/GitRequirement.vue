<script setup lang="ts">
import { computed, onMounted, onScopeDispose, ref, shallowRef } from 'vue'
import type { GitRequirement } from '../../../../shared/git/git-requirement'
import { gitMinimum } from '../../../../shared/git/git-version'
import { api } from '../../app/api'
import { useDomEvent } from '../../composables/use-dom-event'
import { useStartMessages } from '../../composables/use-start-i18n'

const props = defineProps<{ project: boolean }>()
const t = useStartMessages()
const words = computed(() => t.value.gitActions.installation)
const status = shallowRef<GitRequirement>()
const checking = ref(false)
const failed = ref(false)
const installation = computed(() => status.value?.installation)
const problem = computed(() => failed.value || installation.value?.state !== 'ready')
const repository = computed(() => status.value?.repository)
const detail = computed(() => {
  if (problem.value) return [words.value.required(gitMinimum), words.value.install].join(' ')
  const state = repository.value
  return state === 'untrusted' || state === 'unavailable' ? words.value[state] : undefined
})
const visible = computed(() => (status.value || failed.value) && (!props.project || !!detail.value))
const label = computed(() => {
  const git = installation.value
  if (failed.value || !git) return words.value.failed
  return [words.value[git.state], git.version].filter(Boolean).join(' ')
})
let revision = 0
onScopeDispose(
  api.gitActions.onInstallationChanged((value) => {
    revision++
    status.value = { installation: value, repository: 'unchecked' }
    failed.value = false
    if (!checking.value) void check()
  })
)

async function check(refresh = false) {
  if (checking.value) return
  checking.value = true
  const started = revision
  try {
    const result = await api.gitActions.requirement({ refresh })
    if (started === revision) status.value = result
    failed.value = false
  } catch {
    failed.value = true
  } finally {
    checking.value = false
    if (started !== revision) void check()
  }
}
onMounted(() => void check())
useDomEvent('window', 'focus', () => void check())
</script>

<template>
  <section v-if="visible" class="git-requirement" :class="{ problem: detail }">
    <div role="status">
      <strong>{{ label }}</strong>
      <span v-if="installation?.file" class="mono path" :title="installation.file">{{ installation.file }}</span>
      <p v-if="detail">{{ detail }}</p>
    </div>
    <button type="button" class="button small" :disabled="checking" @click="check(true)">
      {{ checking ? words.checking : words.check }}
    </button>
  </section>
</template>

<style scoped>
.git-requirement {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 6px 16px;
  font-size: var(--text-s);
  color: var(--muted);
}
.git-requirement > div {
  min-width: 0;
  overflow-wrap: anywhere;
}
.path {
  margin-inline-start: 10px;
}
.problem {
  background: var(--red-bg);
  color: var(--red);
}
.problem p {
  margin: 3px 0;
}
.git-requirement button {
  flex: none;
}
</style>
