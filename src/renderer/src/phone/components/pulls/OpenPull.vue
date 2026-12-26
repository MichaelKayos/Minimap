<script setup lang="ts">
/** Der offene Pull Request mit seinen Wegen: zurück, in eine Session dazu, in einen neuen Chat. */
import { usePhone } from '../../composables/use-phone'
import { useRemoteText } from '../../composables/use-remote-text'
import PullView from './PullView.vue'

const t = useRemoteText()
const { navigation, opened, sessions, backlog, starts } = usePhone()
const { part } = navigation
const { pull } = opened
const { rows } = sessions
const { starting, problem } = starts
</script>

<template>
  <PullView
    v-if="pull"
    :pull="pull"
    :rows="rows"
    :tab="part"
    :model-value="starts.written(pull.id)"
    :starting="starting"
    :problem="problem"
    @update:tab="navigation.show({ part: $event })"
    @update:model-value="starts.write(pull.id, $event)"
    @start="starts.start"
    @open="navigation.openSession"
    @session="navigation.openForm"
    @ci="backlog.noteCi(pull.id, $event)"
    @handed="backlog.handed"
    @device="navigation.toSettings"
    @back="navigation.closePull(pull.id)"
    @gone="navigation.lost({ tab: 'pulls' }, t.pulls.gone)"
  />
</template>
