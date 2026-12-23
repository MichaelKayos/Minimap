<script setup lang="ts">
import PrRemotePreview from './PrRemotePreview.vue'
import PrRemoteDiscussion from './PrRemoteDiscussion.vue'
import { computed, ref, watch } from 'vue'
import type { PullRequest } from '../../../../shared/pull-requests'
import type { PrRemote } from '../../../../shared/pr-remote'
import { usePrMessages } from '../../composables/use-pr-messages'
import { usePullRequestsStore } from '../../stores/pull-requests'

const props = defineProps<{ pr: PullRequest }>()
const store = usePullRequestsStore()
const t = usePrMessages()
const m = computed(() => t.value.pullRequests.remoteActions)
const number = ref<number>()
const reply = ref<number | null>(null)
const preview = ref<PrRemote>()
const notice = ref('')
const remote = computed(() => store.inspection?.discussion)
const suggestions = computed(() =>
  store.items.filter(
    (p) =>
      !p.local &&
      !p.closed &&
      p.github &&
      p.branch === props.pr.branch &&
      p.base === props.pr.base &&
      p.github.head === store.inspection?.head
  )
)
const key = computed(() =>
  JSON.stringify(['github', props.pr.id, props.pr.github?.repository, props.pr.github?.number, reply.value])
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
  const gh = props.pr.github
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
  const { repository, number: prNumber, head, login } = current
  const version = { repository, number: prNumber, head, login }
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
  if (request.op === 'comment') {
    draft.value = ''
    reply.value = null
  }
  preview.value = undefined
  notice.value = request.op === 'comment' ? m.value.sent : m.value.changed
  await store.inspect()
}
</script>
<template>
  <section>
    <h2>{{ m.heading }}</h2>
    <p v-if="notice" role="status">{{ notice }}</p>
    <PrRemotePreview
      v-if="preview"
      :pr="pr"
      :preview="preview"
      :busy="busy"
      @cancel="preview = undefined"
      @confirm="confirm"
    />
    <template v-else-if="pr.github">
      <p>{{ pr.github.repository }} #{{ pr.github.number }}</p>
      <button v-if="pr.local" class="button" :disabled="busy" @click="prepare('unpair')">{{ m.unpair }}</button>
      <PrRemoteDiscussion
        v-if="remote"
        :pr="pr"
        :remote="remote"
        :busy="busy"
        v-model:draft="draft"
        v-model:reply="reply"
        @prepare="prepare"
      />
      <p v-else>{{ m.offline }}</p>
    </template>
    <template v-else-if="activeRepo">
      <h3>{{ m.pair }}</h3>
      <p>{{ activeRepo }} · {{ pr.branch }} → {{ pr.base }}</p>
      <button v-for="p in suggestions" :key="p.id" class="button" @click="number = p.github?.number">
        #{{ p.github?.number }} {{ p.title }}
      </button>
      <div class="pr-row">
        <label>{{ m.prNumber }} <input type="number" v-model.number="number" min="1" /></label>
        <button class="button" :disabled="busy || invalidNumber" @click="prepare('pair')">
          {{ m.previewPair }}
        </button>
      </div>
    </template>
    <p v-else>{{ m.offline }}</p>
    <button v-if="!preview" class="button quiet" :disabled="busy" @click="store.inspect()">{{ m.refresh }}</button>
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
