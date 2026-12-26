<script setup lang="ts">
/** Das offene Formular für einen neuen Chat. */
import { usePhone } from '../../composables/use-phone'
import NewSession from './NewSession.vue'

const { navigation, opened, starts } = usePhone()
const { route } = navigation
const { form, source, inPull } = opened
const { busy, named, problem } = starts
</script>

<template>
  <NewSession
    v-if="form !== undefined"
    :model-value="starts.written(form)"
    :source="source"
    :pull="inPull"
    :named="named"
    :idea="!!route.idea"
    :starting="busy"
    :problem="problem"
    @update:model-value="starts.write(form, $event)"
    @start="starts.start"
    @back="navigation.closeForm"
    @device="navigation.toSettings"
  />
</template>
