<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { usePageHeading } from '../../composables/use-page-heading'
import { usePrMessages } from '../../composables/use-pr-messages'
import { usePullRequestsStore } from '../../stores/pull-requests'
import { useWorkContextsStore } from '../../stores/work-contexts'
import PrHeading from './PrHeading.vue'
import PrList from './PrList.vue'
import PrDetail from './PrDetail.vue'
import PrComposer from './PrComposer.vue'
import './pull-requests.css'

const t = usePrMessages()
const m = computed(() => t.value.pullRequests)
const store = usePullRequestsStore()
const contexts = useWorkContextsStore()
const body = ref<HTMLElement>()
usePageHeading(computed(() => body.value?.querySelector('h1') ?? null))
const listing = computed(() => !store.id && !store.creating)

async function refresh() {
  await store.load()
  if (store.selected) void store.inspect()
}
onMounted(() => {
  if (!contexts.loaded) void contexts.load()
  void refresh()
})
watch(
  () => store.id,
  () => {
    if (store.id) void store.inspect()
  }
)
watch([listing, () => store.id], async () => {
  await nextTick()
  if (!body.value) return
  body.value.scrollTop = listing.value ? store.scroll : 0
  body.value.querySelector('h1')?.focus({ preventScroll: true })
})
function remember() {
  if (listing.value && body.value) store.scroll = body.value.scrollTop
}
async function created(id: string) {
  await store.load()
  store.open(id)
}
</script>
<template>
  <section class="pr-page" ref="body" @scroll.passive="remember">
    <div class="pr-content">
      <PrHeading :listing="listing" @refresh="refresh" /><template v-if="store.creating"
        ><h1 tabindex="-1">{{ m.newPr }}</h1>
        <PrComposer :context-id="store.context || undefined" @created="created" @cancel="store.showList()"
      /></template>
      <PrDetail v-else-if="store.selected" :key="store.selected.id" :pr="store.selected" />
      <p v-else-if="store.id && !store.loading">{{ m.missing }}</p>
      <PrList v-else-if="listing && store.snapshot" />
    </div>
  </section>
</template>
