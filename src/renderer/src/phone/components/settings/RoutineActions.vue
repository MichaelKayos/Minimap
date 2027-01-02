<script setup lang="ts">
import { computed } from 'vue'
import type { RoutineRow } from '../../../../../shared/remote/routines'
import { useRemoteText } from '../../composables/use-remote-text'
import UButton from '@nuxt/ui/components/Button.vue'
const t = useRemoteText()
const words = computed(() => t.value.routines)

const props = defineProps<{ row: RoutineRow; busy: boolean; stopping: boolean }>()
const removing = defineModel<boolean>('removing', { required: true })
defineEmits<{ stop: []; edit: []; act: [action: 'run' | 'toggle' | 'remove'] }>()
const running = computed(() => props.row.runs[0]?.status === 'running')
const lost = computed(() => props.row.runs[0]?.status === 'storage')
const locked = computed(() => props.busy || running.value || lost.value)
const stopLabel = computed(() => (props.stopping ? words.value.stopping : words.value.stop))
const toggleLabel = computed(() => (props.row.config.enabled ? words.value.pause : words.value.resume))
</script>
<template>
  <div v-if="removing" class="flex flex-wrap gap-2">
    <p>{{ words.confirm }}</p>
    <UButton color="error" class="min-h-11" :disabled="busy" @click="$emit('act', 'remove')">{{ t.remove }}</UButton
    ><UButton variant="ghost" class="min-h-11" @click="removing = false">{{ t.cancel }}</UButton>
  </div>
  <div v-else class="flex flex-wrap gap-2 py-2">
    <UButton
      v-if="running"
      class="min-h-11"
      color="error"
      variant="soft"
      :disabled="busy || stopping"
      @click="$emit('stop')"
      >{{ stopLabel }}</UButton
    >
    <UButton v-else-if="!row.needsBinding" class="min-h-11" :disabled="busy || lost" @click="$emit('act', 'run')">{{
      words.run
    }}</UButton>
    <UButton
      v-if="!row.needsBinding && row.config.trigger !== 'manual'"
      class="min-h-11"
      variant="soft"
      :disabled="locked"
      @click="$emit('act', 'toggle')"
      >{{ toggleLabel }}</UButton
    >
    <UButton
      class="min-h-11"
      color="neutral"
      :variant="row.needsBinding ? 'solid' : 'ghost'"
      :disabled="locked"
      @click="$emit('edit')"
      >{{ words.edit }}</UButton
    >
    <UButton class="min-h-11" color="error" variant="ghost" :disabled="busy || running" @click="removing = true">{{
      t.remove
    }}</UButton>
  </div>
</template>
