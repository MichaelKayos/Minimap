<script setup lang="ts">
import { computed } from 'vue'
import type { PaneId } from '../../../../shared/pane'
import { usePaneHandle } from '../../composables/use-pane-handle'
import { useViewStore } from '../../stores/view'
import PaneActions from '../frame/PaneActions.vue'
import '../frame/pane-bar.css'

const props = defineProps<{ pane?: PaneId | undefined; title: string; facts: string[] }>()
const mainView = useViewStore()
const handle = usePaneHandle(() => props.pane)
const active = computed(() => mainView.isSplit && mainView.activePane === props.pane)
</script>
<template>
  <header class="bar" :class="{ 'active-pane': active }" v-bind="handle">
    <div class="identity">
      <h1 class="title truncate">
        <bdi>{{ title }}</bdi>
      </h1>
      <p class="facts inline-facts">
        <span v-for="(fact, i) in facts" :key="i" class="fact mono">{{ fact }}</span>
      </p>
    </div>
    <slot /><PaneActions v-if="pane" :pane="pane" />
  </header>
</template>
