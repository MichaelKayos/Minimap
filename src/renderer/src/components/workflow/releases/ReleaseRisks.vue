<script setup lang="ts">
/** Die Risiken eines offenen Releases auf seiner Seite (D18), je mit den betroffenen Tickets; ohne Risiko nichts. */
import { computed } from 'vue'
import type { Release } from '../../../../../shared/releases/model'
import { useMessages } from '../../../composables/use-i18n'
import { useToday } from '../../../composables/use-today'
import { useReleasesStore } from '../../../stores/releases'
import { releaseRisks } from '../../../workflow/release-risks'
import type { ReleaseSource } from '../../../workflow/releases-view'
import RiskWord from './RiskWord.vue'
import ScopeRow from './ScopeRow.vue'
import './framed-list.css'

const props = defineProps<{ release: Release; source: ReleaseSource }>()

const releases = useReleasesStore()
const t = useMessages()
const today = useToday()
const risks = computed(() =>
  releaseRisks(
    props.release,
    releases.lists.open.map(({ release }) => release),
    props.source,
    today.value
  )
)
</script>

<template>
  <section v-if="risks.length" class="release-risks" aria-labelledby="release-risks">
    <h2 id="release-risks">{{ t.workflow.releases.risks.title }}</h2>
    <ul class="risks">
      <li v-for="risk in risks" :key="risk.key">
        <RiskWord class="word" :risk="risk" />
        <ul v-if="risk.tickets.length" class="framed-list tickets">
          <li v-for="ticket in risk.tickets" :key="ticket.path">
            <ScopeRow :reference="ticket.reference" :title="ticket.title">
              <span class="detail">{{ ticket.detail }}</span>
            </ScopeRow>
          </li>
        </ul>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.release-risks {
  margin-bottom: 24px;
}

h2 {
  margin: 0 0 8px;
  font-size: var(--text-base);
  font-weight: 700;
}

.risks {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.word {
  font-size: var(--text-m);
  font-weight: 600;
}

.risks .tickets {
  margin-top: 6px;
}

.detail {
  color: var(--muted);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}
</style>
