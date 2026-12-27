<script setup lang="ts">
/**
 * Der Vergleich zweier Berichtsstände (agent-driven-interactions/31, fuehrung.md „Bericht“): eine frühere Fassung aus
 * der Versionshistorie (Ticket 17) gegen die gezeigte. Je Zustand die Befunde, Zustand immer als Wort; ein
 * verschiedener Prüfumfang steht benannt daneben. Liest nur; ohne frühere Fassung zeigt der Baustein nichts.
 */
import { computed, ref, shallowRef, watch } from 'vue'
import type { FrameItem } from '../../../../shared/interactions/frame'
import type { ReportComparison } from '../../../../shared/interactions/report-compare'
import { api } from '../../app/api'
import { useMessages } from '../../composables/use-i18n'
import { reportError } from '../../errors/report-error'
import LoadingNotice from '../ui/LoadingNotice.vue'
import ReportCompareResult from './ReportCompareResult.vue'

const props = defineProps<{ item: FrameItem }>()

const messages = useMessages()
const t = computed(() => messages.value.interactions.report.compare)
const earlier = ref<number[]>([])
const chosen = ref<number>()
const comparison = shallowRef<ReportComparison>()
const loading = ref(false)
const failed = ref(false)

watch(
  () => [props.item.interactionId, props.item.version] as const,
  async ([interactionId, version]) => {
    comparison.value = undefined
    chosen.value = undefined
    failed.value = false
    const listed = await api.interactions.versions({ interactionId }).catch(() => [])
    if (version !== props.item.version) return
    earlier.value = Array.isArray(listed) ? listed.filter((entry) => !entry.current).map((entry) => entry.version) : []
  },
  { immediate: true }
)

async function compare(version: number | undefined): Promise<void> {
  chosen.value = version
  comparison.value = undefined
  failed.value = false
  if (version === undefined) return
  loading.value = true
  try {
    const result = await api.interactionReport.compare({ interactionId: props.item.interactionId, version })
    if (chosen.value !== version) return
    if ('reason' in result) failed.value = true
    else comparison.value = result.comparison
  } catch (error) {
    reportError('Bericht: Vergleich', error)
    failed.value = true
  } finally {
    loading.value = false
  }
}

const onPick = (event: Event) => {
  const value = (event.target as HTMLSelectElement).value
  void compare(value === '' ? undefined : Number(value))
}
</script>

<template>
  <section v-if="earlier.length" class="compare" data-test="report-compare" :aria-label="t.title">
    <label class="head">
      <span class="label">{{ t.with }}</span>
      <select :value="chosen ?? ''" data-test="compare-version" @change="onPick">
        <option value="">{{ t.none }}</option>
        <option v-for="version in earlier" :key="version" :value="version">{{ t.version(version) }}</option>
      </select>
    </label>
    <LoadingNotice v-if="loading" :label="t.loading" />
    <p v-else-if="failed" class="problem" role="alert">{{ t.failed }}</p>
    <ReportCompareResult v-else-if="comparison" :comparison="comparison" />
  </section>
</template>

<style scoped>
.compare {
  display: grid;
  gap: 4px;
  min-width: 0;
}
.compare {
  padding-top: 8px;
  border-top: 1px solid var(--line);
}
.head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 8px;
}
.label {
  font-weight: 600;
}
.problem {
  margin: 0;
  color: var(--red);
}
</style>
