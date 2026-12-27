<script setup lang="ts">
/**
 * Welcher Rechner den Pull Request beansprucht (workflows/85), mit „Freigeben“. Ohne Anspruch, und wenn GitHub beim Laden
 * nicht antwortet, steht hier nichts.
 */
import { computed, nextTick, ref, shallowRef, useTemplateRef, watch } from 'vue'
import type { PullClaim } from '../../../../shared/pull-request-claim'
import type { PrPlatform } from '../../../../shared/pr-platform'
import { pullRequestClaimTexts } from '../../../../shared/i18n/pull-request-claims'
import { api } from '../../app/api'
import { useClaimRelease } from '../../composables/use-claim-release'
import { currentLanguage } from '../../composables/use-i18n'
import { requestClient } from '../../pull-requests/client'
import { usePullRequestStackStore } from '../../stores/pull-request-stack'
import { claimProblem } from '../../pull-requests/stack-lines'
import { formatTime, formatWhen } from '../../util/format'

const props = defineProps<{ github: PrPlatform }>()
const store = usePullRequestStackStore()
const sure = useClaimRelease()
const t = computed(() => pullRequestClaimTexts[currentLanguage()])
const claim = shallowRef<PullClaim | null>(null)
const problem = ref('')
const busy = ref(false)
const row = useTemplateRef('row')

const target = () => ({ repository: props.github.repository, number: props.github.number })
const key = () => `${props.github.repository}#${props.github.number}`

async function load() {
  const shown = key()
  const reply = await requestClient(api)
    .claim(target())
    .catch(() => undefined)
  if (key() === shown) claim.value = reply && 'value' in reply ? reply.value : null
}
watch(
  key,
  () => {
    claim.value = null
    problem.value = ''
    void load()
  },
  { immediate: true }
)

const holder = computed(() => {
  const { machine, own } = claim.value ?? {}
  return [machine ?? t.value.unknown, own && t.value.own].filter(Boolean).join(' · ')
})

async function release() {
  const found = claim.value
  if (!found) return
  const shown = key()
  const pull = target()
  if (!(await sure(shown, found))) return
  const buttons = [...(row.value?.closest('section')?.querySelectorAll('button') ?? [])]
  const from = buttons.findIndex((one) => row.value?.contains(one))
  busy.value = true
  const reason = await store.releaseClaim({ ...pull, tag: found.tag })
  busy.value = false
  if (key() !== shown) return
  if (!reason) claim.value = null
  problem.value = reason ? claimProblem(reason, t.value) : ''
  if (reason === 'stale') await load()
  await nextTick()
  focusNear([...buttons.slice(from), ...buttons.slice(0, from).toReversed()])
}
/** Der Knopf war gesperrt oder ist weg: zurück zu ihm, sonst zur nächsten Aktion der Übersicht, sonst zur vorigen. */
function focusNear(buttons: readonly HTMLButtonElement[]) {
  const focused = document.activeElement
  if (focused && focused !== document.body && focused.isConnected) return
  buttons.find((one) => one.isConnected && !one.disabled)?.focus()
}
</script>
<template>
  <div v-if="claim || problem" ref="row" class="pr-row">
    <template v-if="claim">
      <span>{{ t.title }} {{ holder }}</span>
      <time v-if="claim.since !== null" :title="formatTime(claim.since)">{{ formatWhen(claim.since) }}</time>
      <button class="button" :disabled="busy" @click="release">{{ t.release }}</button>
    </template>
    <p v-if="problem" class="pr-warning" role="status">{{ problem }}</p>
  </div>
</template>
