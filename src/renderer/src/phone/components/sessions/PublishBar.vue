<script setup lang="ts">
/** Unter einer Idee: wohin ihr Draft-PR geht, das Anlegen, und was dabei schiefging. */
import { computed } from 'vue'
import type { IdeaPlace } from '../../../../../shared/remote/publish'
import type { PublishProblem } from '../../api/ideas'
import { useRemoteText } from '../../composables/use-remote-text'
import ScreenBar from '../frame/ScreenBar.vue'

const props = defineProps<{
  allowed: boolean
  place: IdeaPlace | undefined
  /** Es gibt ihn schon; hier steht dann nur, ob er den letzten Stand hat. */
  exists: boolean
  running: boolean
  problem: PublishProblem | undefined
  /** Der Entwurf ist leer, der Agent schreibt gerade daran, oder der Rechner fehlt. */
  locked: boolean
  /** Der nächste Schritt; steht schon eine Nachricht da, ist es das Senden. */
  main: boolean
}>()
const emit = defineEmits<{ publish: []; load: []; device: [] }>()
const t = useRemoteText()
const target = computed(() => {
  if (!props.place) return t.value.loading
  return `${props.place.repository} · ${props.place.isPublic ? t.value.idea.public : t.value.idea.private}`
})
/** Ohne Ziel bleibt nach einem Fehler nur, noch einmal zu lesen, wohin er ginge. */
const lost = computed(() => !!props.problem && !props.place)
const action = computed(() => {
  if (lost.value) return { word: t.value.retry, primary: false, disabled: false, run: () => emit('load') }
  return {
    word: props.problem ? t.value.retry : t.value.idea.publish,
    primary: props.main && !props.problem,
    disabled: props.locked || !props.place,
    run: () => emit('publish')
  }
})
const shown = computed(() => props.running || !!props.problem || !props.exists)
</script>

<template>
  <ScreenBar v-if="shown" class="publish">
    <template v-if="!allowed">
      <span>{{ t.noRight }}</span>
      <button type="button" class="button" @click="$emit('device')">{{ t.toDevice }}</button>
    </template>
    <span v-else-if="running" role="status">{{ t.idea.publishing }}</span>
    <template v-else>
      <span
        ><b v-if="problem" class="problem" role="alert">{{ t.idea.problem[problem] }}</b
        ><span v-if="!lost">{{ target }}</span></span
      >
      <button
        type="button"
        class="button"
        :class="{ primary: action.primary }"
        :disabled="action.disabled"
        @click="action.run"
      >
        {{ action.word }}
      </button>
    </template>
  </ScreenBar>
</template>

<style scoped>
.problem {
  display: block;
}
</style>
