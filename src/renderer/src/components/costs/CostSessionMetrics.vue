<script setup lang="ts">
/**
 * Alle Kennzahlen einer Session aus kosten/12 (kosten/07): Werkzeugaufrufe, Subagenten,
 * geänderte Dateien und Zeilen, Prompts, Turns, Verdichtungen, Skills, Websuchen, Werkzeugzeit,
 * Pull Requests und ob sie im Worktree lief; dazu die Werkzeuge je Name mit Fehlern, die
 * Subagenten je Typ, die Skills und die Liste der geänderten Dateien (nur lokal, nie im CSV).
 */
import { computed } from 'vue'
import type { MetricsSum } from '../../../../shared/claude-data/session-metrics'
import { useMessages } from '../../composables/use-i18n'
import { countRows, sessionMetricFigures, toolRows } from '../../costs/figures'
import { formatCount } from '../../costs/format'
import CostCountTable from './CostCountTable.vue'
import CostSumLine from './CostSumLine.vue'
import './cost-page.css'

const props = defineProps<{ metrics: MetricsSum }>()
const t = useMessages()

const figures = computed(() => sessionMetricFigures(props.metrics))
const tools = computed(() => toolRows(props.metrics).map(({ name, calls, failed }) => ({ name, count: calls, failed })))
const subagentTypes = computed(() => countRows(props.metrics.subagentTypes))
const skills = computed(() => countRows(props.metrics.skills))
</script>

<template>
  <section class="cost-section cost-metrics" aria-labelledby="cost-metrics-title">
    <div class="cost-section-head"><h2 id="cost-metrics-title">{{ t.costs.sections.metrics }}</h2></div>
    <CostSumLine :figures="figures" />
    <div class="cost-columns">
      <CostCountTable
        v-if="tools.length"
        data-cost-metric="tools"
        :title="t.costs.sections.byTool"
        :column="t.costs.columns.tool"
        :count-label="t.costs.columns.calls"
        :failed-label="t.costs.columns.errors"
        :rows="tools"
      />
      <CostCountTable
        v-if="subagentTypes.length"
        data-cost-metric="subagents"
        :title="t.costs.sections.bySubagentType"
        :column="t.costs.columns.subagentType"
        :count-label="t.costs.columns.count"
        :rows="subagentTypes"
      />
      <CostCountTable
        v-if="skills.length"
        data-cost-metric="skills"
        :title="t.costs.sections.bySkill"
        :column="t.costs.columns.skill"
        :count-label="t.costs.columns.count"
        :rows="skills"
      />
      <div v-if="metrics.changedFiles.length" data-cost-metric="files">
        <h3>{{ t.costs.sections.changedFiles }}</h3>
        <ul class="list">
          <li v-for="path in metrics.changedFiles" :key="path" class="mono">{{ path }}</li>
        </ul>
        <p v-if="metrics.outsideFiles" class="cost-footnote">
          {{ t.costs.metrics.outsideFiles(formatCount(metrics.outsideFiles)) }}
        </p>
      </div>
      <div v-if="metrics.prs.length" data-cost-metric="prs">
        <h3>{{ t.costs.sections.pullRequests }}</h3>
        <ul class="list">
          <li v-for="pr in metrics.prs" :key="pr.url" :title="pr.url">
            #{{ pr.number
            }}<template v-if="pr.repository">{{ ' ' }}<span class="mono">{{ pr.repository }}</span></template>
          </li>
        </ul>
      </div>
    </div>
  </section>
</template>

<style scoped>
.list {
  display: grid;
  gap: 4px;
  margin: 0;
  padding: 10px 12px;
  list-style: none;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-l);
}

.list .mono {
  font-family: var(--mono);
  font-size: var(--text-s);
  overflow-wrap: anywhere;
}
</style>
