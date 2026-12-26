<script setup lang="ts">
/** Der Clickdummy: je Zustand das Fenster am Rechner oder das Handy, beide mit demselben Hauptchat. */
import { computed, ref } from 'vue'
import { useClickdummy } from '@clickdummy/kit'
import '../handyseite.css'
import { branchChat, branched, chat, many } from './daten'
import Handy from './Handy.vue'
import Rechner from './Rechner.vue'

const { state, isOn, load } = useClickdummy()
const none = isOn('keine')
const items = computed(() => (none ? [] : load ? many : branched))
const place = computed(() => state.value.split('-')[0])
const part = computed(() => state.value.split('-')[1])
const opened = ref('csv')
const show = (next: string): void => void (state.value = next ? `${place.value}-${next}` : String(place.value))
const view = computed(() => ({
  items: items.value,
  inline: isOn('verlauf'),
  part: part.value,
  messages: part.value === 'session' ? branchChat : chat,
  current: items.value.find(({ id }) => id === opened.value) ?? branched[0]!
}))
function open(id: string): void {
  opened.value = id
  show('session')
}
</script>

<template>
  <Handy v-if="place === 'handy'" v-bind="view" @show="show" @open="open" />
  <Rechner v-else v-bind="view" @show="show" @open="open" />
</template>
