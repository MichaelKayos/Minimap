<script setup lang="ts">
import { computed, ref } from 'vue'
import { useNow } from '../../../composables/use-now'
import { useWorkflowAutopilotsStore } from '../../../stores/workflow-autopilots'
import { githubRead } from '../../../workflows/autopilots/lines'
import { GITHUB, texts } from '../../../workflows/autopilots/texts'
import AppIcon from '../../ui/AppIcon.vue'

// Wann Minimap GitHub zuletzt las, oder warum es scheiterte; nur, solange ein Autopilot auf Pull Requests hört.
const store = useWorkflowAutopilotsStore()
const now = useNow()
const reading = ref(false)
const l = computed(() => texts().github)
const reason = computed(() => store.github?.reason && l.value.reasons[store.github.reason])
const read = computed(() => store.github && githubRead(store.github, now.value))
async function refresh() {
  if (reading.value) return
  reading.value = true
  await store.readNow()
  reading.value = false
}
</script>
<template>
  <template v-if="store.github">
    <span class="github"
      >{{ GITHUB }}<span role="status">{{ reason && ` · ${reason}` }}</span>{{ read && ` · ${read}` }}</span
    >
    <button
      type="button"
      class="button quiet"
      :aria-label="l.refresh"
      :title="l.refresh"
      :aria-disabled="reading || undefined"
      @click="refresh"
    >
      <AppIcon name="reload" />
    </button>
  </template>
</template>
<style scoped>
.github {
  color: var(--muted);
  font-size: var(--text-m);
}
</style>
