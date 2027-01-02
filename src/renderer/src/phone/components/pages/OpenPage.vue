<script setup lang="ts">
/** Ein geöffneter Bericht oder eine eigene Seite eines Agenten. Eine neue Fassung erscheint von selbst. */
import { Monitor } from '@lucide/vue'
import { computed } from 'vue'
import { usePage } from '../../composables/use-pages'
import { usePhone } from '../../composables/use-phone'
import { provideReferences } from '../../composables/use-references'
import { useRemoteText } from '../../composables/use-remote-text'
import ScreenContent from '../frame/ScreenContent.vue'
import ScreenTop from '../frame/ScreenTop.vue'
import ScreenView from '../frame/ScreenView.vue'
import LoadingState from '../ui/LoadingState.vue'
import StaleNotice from '../ui/StaleNotice.vue'
import ViewEmpty from '../ui/ViewEmpty.vue'
import PageDraft from './PageDraft.vue'
import PageReport from './PageReport.vue'
import PageTime from './PageTime.vue'

const t = useRemoteText()
const { navigation } = usePhone()
const opened = navigation.route.value.page
const {
  value: page,
  failed,
  refresh
} = usePage(opened?.id ?? '', () => {
  const { page: _page, ticket: _ticket, ...under } = navigation.route.value
  navigation.lost(under, t.value.reports.gone)
})
const row = computed(() => page.value?.row ?? opened)
provideReferences(computed(() => page.value?.links ?? {}))
</script>

<template>
  <ScreenView v-if="row">
    <template #header>
      <ScreenTop :title="row.title || t.reports.purpose[row.purpose]" long @back="navigation.closePage()">
        <PageTime :page="row" class="truncate" />
      </ScreenTop>
    </template>
    <PageDraft v-if="page?.draft" :address="page.draft" :title="row.title || t.reports.purpose[row.purpose]" />
    <ScreenContent v-else>
      <LoadingState v-if="!page" :text="t.waits.page" form="text" :failed="failed" @retry="refresh" />
      <template v-else>
        <StaleNotice :stale="failed" @retry="refresh" />
        <PageReport v-if="page.report" :report="page.report" />
        <ViewEmpty v-else :icon="Monitor" :title="t.reports.onComputer" />
      </template>
    </ScreenContent>
  </ScreenView>
</template>
