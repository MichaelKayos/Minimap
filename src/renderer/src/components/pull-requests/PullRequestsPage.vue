<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { usePageHeading } from '../../composables/use-page-heading'
import { usePrMessages } from '../../composables/use-pr-messages'
import { usePrWorkspace } from '../../composables/use-pr-workspace'
import PrHeading from './PrHeading.vue'
import PrList from './PrList.vue'
import PrDetail from './PrDetail.vue'
import PrComposer from './PrComposer.vue'
import './pull-requests.css'

const t = usePrMessages()
const m = computed(() => t.value.pullRequests)
const { store, listing, refresh, created, listScroll } = usePrWorkspace()
const body = ref<HTMLElement>()
usePageHeading(computed(() => body.value?.querySelector('h1') ?? null))
watch([listing, () => store.id], async () => {
  await nextTick()
  if (!body.value) return
  body.value.scrollTop = listing.value ? listScroll.value : 0
  body.value.querySelector('h1')?.focus({ preventScroll: true })
})
function remember() {
  if (listing.value && body.value) listScroll.value = body.value.scrollTop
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
