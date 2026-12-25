<script setup lang="ts">
import { prReference } from '../../../../shared/pr-platform'
import { nameOf } from '../../pull-requests/list'
import PrRemotePreview from './PrRemotePreview.vue'
import PrRemoteDiscussion from './PrRemoteDiscussion.vue'
import { computed, ref, watch } from 'vue'
import type { PullRequest } from '../../../../shared/pull-requests'
import type { PrRemote } from '../../../../shared/pr-remote'
import { usePrMessages } from '../../composables/use-pr-messages'
import { usePrPlatform } from '../../composables/use-pr-platform'
import { usePullRequestsStore } from '../../stores/pull-requests'

const props = defineProps<{ pr: PullRequest }>()
const store = usePullRequestsStore()
const t = usePrMessages()
const m = computed(() => t.value.pullRequests.remoteActions)
const platform = usePrPlatform(() => props.pr)
const name = computed(() => platform.value ?? '')
const number = ref<number>()
const reply = ref<number | null>(null)
const preview = ref<PrRemote>()
const notice = ref('')
const remote = computed(() => store.inspection?.discussion)
/** Warum das Formular fehlt: Ist der Stand der Plattform da, fehlt nur das Konto; Lesen geht, schreiben nicht. */
const missing = computed(() => {
  const info = store.inspection
  const read = !!info && !info.onlyLocal && info.description !== undefined
  return read && info.login === undefined ? t.value.pullRequests.noAccount : m.value.offline(name.value)
})
const suggestions = computed(() =>
  store.items.filter(
    (p) =>
      !p.local &&
      !p.closed &&
      p.platform &&
      p.branch === props.pr.branch &&
      p.base === props.pr.base &&
      p.platform.head === store.inspection?.head
  )
)
const key = computed(() =>
  JSON.stringify([
    props.pr.id,
    props.pr.platform?.kind,
    props.pr.platform?.repository,
    props.pr.platform?.number,
    reply.value
  ])
)
const draft = computed({
  get: () => store.drafts.get(key.value) ?? '',
  set: (value) => store.drafts.set(key.value, value)
})
const busy = computed(() => store.saving || store.inspecting)
watch(
  () => props.pr.id,
  () => {
    number.value = undefined
    reply.value = null
    preview.value = undefined
    notice.value = ''
  }
)

function prepare(op: PrRemote['op']) {
  const gh = props.pr.platform
  const info = store.inspection
  const current = remote.value
  notice.value = ''
  if (op === 'unpair' && gh) {
    preview.value = { op, number: gh.number, repository: gh.repository }
  } else if (op === 'pair' && info?.repository && number.value) {
    preview.value = { op, number: number.value, repository: info.repository, head: info.head, base: info.base }
  } else if (current) prepareDiscussion(op, current)
}
function prepareDiscussion(op: PrRemote['op'], current: NonNullable<typeof remote.value>) {
  const { repository, number: prNumber, head, login, account } = current
  const version = { repository, number: prNumber, head, login, ...(account !== undefined && { account }) }
  if (op === 'comment') preview.value = { ...version, op, reply: reply.value, body: draft.value }
  if (op === 'push' || op === 'pull')
    preview.value = { ...version, op, previous: current.description, local: props.pr.description }
}
const invalidNumber = computed(() => !number.value || !Number.isSafeInteger(number.value) || number.value < 1)
const activeRepo = computed(() => (props.pr.local ? store.inspection?.repository : undefined))
async function confirm() {
  const request = preview.value
  const id = props.pr.id
  if (!request || busy.value) return
  const sent = await store.change({ kind: 'remote', id, request: { ...request } })
  if (!sent || props.pr.id !== id) return
  if (request.op === 'comment' && draft.value === request.body && reply.value === request.reply) {
    draft.value = ''
    reply.value = null
  }
  preview.value = undefined
  notice.value = request.op === 'comment' ? m.value.sent : m.value.changed
}
</script>
<template>
  <section>
    <h2>{{ m.heading(name) }}</h2>
    <p v-if="notice" role="status">{{ notice }}</p>
    <PrRemotePreview
      v-if="preview"
      :pr="pr"
      :preview="preview"
      :busy="busy"
      @cancel="preview = undefined"
      @confirm="confirm"
    />
    <template v-else-if="pr.platform">
      <p>{{ pr.platform.repository }} {{ prReference(pr.platform) }}</p>
      <button v-if="pr.local" class="button" :disabled="busy" @click="prepare('unpair')">{{ m.unpair }}</button>
      <PrRemoteDiscussion
        v-if="remote"
        :pr="pr"
        :platform="name"
        :remote="remote"
        :busy="busy"
        v-model:draft="draft"
        v-model:reply="reply"
        @prepare="prepare"
      />
      <p v-else>{{ missing }}</p>
    </template>
    <template v-else-if="activeRepo">
      <h3>{{ m.pair(name) }}</h3>
      <p>{{ activeRepo }} · {{ pr.branch }} → {{ pr.base }}</p>
      <button v-for="p in suggestions" :key="p.id" class="button" @click="number = p.platform?.number">
        {{ nameOf(p) }}
      </button>
      <div class="pr-row">
        <label>{{ m.prNumber }} <input type="number" v-model.number="number" min="1" /></label>
        <button class="button" :disabled="busy || invalidNumber" @click="prepare('pair')">
          {{ m.previewPair }}
        </button>
      </div>
    </template>
    <p v-else>{{ m.offline(name) }}</p>
    <button v-if="!preview" class="button quiet" :disabled="busy" @click="store.inspect()">
      {{ m.refresh(name) }}
    </button>
  </section>
</template>
<style scoped>
section {
  margin: 16px 0;
  overflow-wrap: anywhere;
}
.pr-row {
  margin-block: 10px;
}
input {
  width: 9em;
}
button.button {
  max-width: 100%;
  white-space: normal;
}
</style>
