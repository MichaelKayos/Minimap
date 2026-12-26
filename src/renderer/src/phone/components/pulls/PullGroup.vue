<script setup lang="ts">
/** Pull Requests des Backlogs: eine Gruppe mit dem, was mit ihnen geschieht, oder ohne `lane` die ganze Liste. */
import { computed } from 'vue'
import type { RemotePull } from '../../../../../shared/remote/pulls'
import { useRemoteText } from '../../composables/use-remote-text'
import { laneTone, type Lane } from '../../pulls/pull-list'
import PullRow from './PullRow.vue'

const props = defineProps<{
  lane: Lane | undefined
  rows: RemotePull[]
  /** Die Kennung des geöffneten Pull Requests. */
  selected: string | undefined
}>()
defineEmits<{ open: [pull: RemotePull] }>()
const t = useRemoteText()
const tone = computed(() => props.lane && laneTone[props.lane])
</script>

<template>
  <section :class="tone">
    <h2 v-if="lane" class="status-label">
      <span v-if="tone" class="status-dot" /><span :class="{ 'status-word': tone }"
        >{{ t.pulls.lanes[lane] }} · {{ rows.length }}</span
      >
    </h2>
    <ul class="rows">
      <li v-for="pull in rows" :key="pull.id">
        <PullRow
          :pull="pull"
          :stated="!lane"
          :aria-current="selected === pull.id || undefined"
          @click="$emit('open', pull)"
        />
      </li>
    </ul>
  </section>
</template>

<style scoped>
h2 {
  display: flex;
}
</style>
