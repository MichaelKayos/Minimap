<script setup lang="ts">
/** Wie dieser Rechner heißt, auf Klick zu ändern (workflows/90): derselbe Name wie in den Kosten und an den Ansprüchen. */
import { computed, onMounted, ref } from 'vue'
import { pullRequestClaimTexts } from '../../../../shared/i18n/pull-request-claims'
import { currentLanguage } from '../../composables/use-i18n'
import { useCostsStore } from '../../stores/costs'
import { texts } from '../../workflows/autopilots/texts'
import CostMachineDialog from '../costs/CostMachineDialog.vue'
import AppIcon from '../ui/AppIcon.vue'

const store = useCostsStore()
const t = computed(() => pullRequestClaimTexts[currentLanguage()])
const field = computed(() => texts().name)
const renaming = ref(false)
onMounted(() => void store.loadMachineLabel())
</script>
<template>
  <button
    v-if="store.machineLabel"
    type="button"
    class="button quiet machine"
    :aria-label="t.renameNamed(store.machineLabel)"
    @click="renaming = true"
  >
    <AppIcon name="rename" /><span>{{ store.machineLabel }}</span>
  </button>
  <CostMachineDialog v-if="renaming" :title="t.machineName" :field="field" @close="renaming = false" />
</template>
<style scoped>
.machine {
  min-width: 0;
}
.machine span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
