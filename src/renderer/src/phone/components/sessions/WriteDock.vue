<script setup lang="ts">
/** Das Eingabefeld eines Chats, in dem dieses Handy schreibt, und darüber, was aus seinen Änderungen werden soll. */
import { computed } from 'vue'
import type { RemoteView } from '../../../../../shared/remote'
import type { ChatPlace } from '../../composables/use-branches'
import type { ImageInput } from '../../composables/use-images'
import type { ChatWork } from '../../composables/use-work'
import ComposeDock from './ComposeDock.vue'
import WorkBar from './WorkBar.vue'

const props = defineProps<{
  /** Fehlt, bis der Chat geladen ist. */
  view: RemoteView | undefined
  running: boolean
  /** Der gezeigte Stand kommt vom Rechner. */
  fresh: boolean
  /** Der Chat lädt noch. */
  loads: boolean
  locked: boolean
  images: ImageInput
  work: ChatWork
  tree: ChatPlace
}>()
defineEmits<{
  send: []
  map: []
  end: []
  interrupt: []
  allowAll: [on: boolean]
}>()
/** Was im Eingabefeld steht. */
const text = defineModel<string>({ required: true })
const composer = computed(() => ({
  writable: props.fresh && !!(props.view?.writable || props.view?.queues),
  queues: !!props.view?.queues,
  interruptible: props.fresh && !!props.view?.runId,
  allowsAll: props.view?.allowsAll
}))
/** Was der Knopf zum Pull Request sagt; ohne fehlt er. */
const pull = computed(() => {
  const { available, refusal, count } = props.work
  return available ? { blocked: !!refusal, count: count ?? 0 } : undefined
})
</script>

<template>
  <WorkBar v-if="work.open && work.available" :work="work" :locked="locked" />
  <ComposeDock
    v-model="text"
    :writable="composer.writable"
    :running="running"
    :queues="composer.queues"
    :interruptible="composer.interruptible"
    :allows-all="composer.allowsAll"
    :images="images"
    :locked="locked"
    :waits="loads"
    :pull="pull"
    :chats="(tree.others ?? 0) + 1"
    :spot="tree.spot?.text"
    @send="$emit('send')"
    @pull="work.toggle(!work.open)"
    @map="$emit('map')"
    @end="$emit('end')"
    @interrupt="$emit('interrupt')"
    @allow-all="$emit('allowAll', $event)"
  />
</template>
