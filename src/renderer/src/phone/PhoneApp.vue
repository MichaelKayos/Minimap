<script setup lang="ts">
/** Remote Control auf dem Handy: füllt die Regionen des Rahmens mit den Ansichten, die das Register zum Weg nennt. */
import { computed, useTemplateRef } from 'vue'
import PhoneFrame from './components/frame/PhoneFrame.vue'
import ScreenNotice from './components/frame/ScreenNotice.vue'
import ScreenView from './components/frame/ScreenView.vue'
import DisconnectedBanner from './components/navigation/DisconnectedBanner.vue'
import TabBar from './components/navigation/TabBar.vue'
import PairingView from './components/pairing/PairingView.vue'
import ListStart from './components/start/ListStart.vue'
import { useConnection } from './composables/use-connection'
import { providePhone } from './composables/use-phone'
import { useViews } from './composables/use-views'

const frame = useTemplateRef('frame')
const { phone, wide, detail, locked, banner, notice, waiting } = providePhone(
  computed(() => frame.value?.panes ?? null)
)
const { route, go } = phone.navigation
const { list, detail: open } = useViews(phone)
const { device } = useConnection()
</script>

<template>
  <PhoneFrame ref="frame" :wide="wide" :detail="detail" :closed="locked">
    <template #gate><PairingView /></template>
    <template #notice>
      <DisconnectedBanner />
      <ScreenNotice :text="banner" />
    </template>
    <template #list>
      <ScreenView>
        <ScreenNotice :text="notice" />
        <component :is="list" />
        <template #footer><ListStart /></template>
      </ScreenView>
    </template>
    <template #view><component :is="open.view" v-if="open" :key="open.key" /></template>
    <template #navigation>
      <TabBar :tab="route.tab" :waiting="waiting" :offered="device" @select="go({ tab: $event })" />
    </template>
  </PhoneFrame>
</template>
