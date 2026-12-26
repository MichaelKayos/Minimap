<script setup lang="ts">
/** Die Mindmap des Gesprächs, zu dem der offene Chat gehört. */
import { treeForm } from '../../composables/use-new-session'
import { usePhone } from '../../composables/use-phone'
import MindMap from './MindMap.vue'

const { navigation, opened, sessions, starts } = usePhone()
const { session } = opened
const { rows } = sessions
const { starting, problem } = starts
</script>

<template>
  <MindMap
    v-if="session"
    :session="session"
    :rows="rows"
    :begin="starts.begin"
    :starting="starting"
    :problem="problem"
    :model-value="starts.written(treeForm(session.id))"
    @update:model-value="starts.write(treeForm(session!.id), $event)"
    @back="navigation.go({ ...navigation.origin(), session })"
    @open="navigation.openSession"
  />
</template>
