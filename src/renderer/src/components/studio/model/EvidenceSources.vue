<script setup lang="ts">
import { computed } from 'vue'
import type { SourceBaseline } from '../../../../../shared/studio/product-model'
import type { modelEvidence } from '../../../../../shared/i18n/de/model-evidence'
import type { useStudioModelStore } from '../../../stores/studio-model'

type Result = Awaited<ReturnType<ReturnType<typeof useStudioModelStore>['evidence']>>
type Sources = Extract<Result, { sources: unknown }>['sources']
const props = defineProps<{
  t: typeof modelEvidence
  kinds: readonly (keyof SourceBaseline)[]
  current: Sources
  previous: Sources | undefined
  saved: SourceBaseline | undefined
}>()

function describe(kind: keyof SourceBaseline) {
  const source = props.current.find((s) => s.kind === kind)
  const reference = props.saved
  const before = reference ? reference[kind] : props.previous?.find((s) => s.kind === kind)?.revision
  const change = before ? (before === source?.revision ? props.t.same : props.t.changed) : props.t.found
  const action = source ? props.t.review[kind] : props.t.unavailable
  return {
    kind,
    source,
    before,
    action: before && before !== source?.revision ? action : undefined,
    change: reference || props.previous ? change : ''
  }
}
const rows = computed(() => props.kinds.map(describe))
</script>
<template>
  <dl>
    <template v-for="{ kind, source, change, before, action } in rows" :key="kind">
      <dt>{{ t[kind] }}</dt>
      <dd v-if="source">
        <code>{{ source.path }}:{{ source.line }}</code> <span>{{ change }}</span><br /><small>{{
          source.revision
        }}</small>
      </dd>
      <dd v-else>{{ t.missing }}</dd>
      <dd v-if="action" class="previous">
        {{ t.previous }} · <small>{{ before }}</small>
        <div>{{ action }}</div>
      </dd>
    </template>
  </dl>
</template>
<style scoped>
dl {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 0.6em 1em;
}
.previous {
  grid-column: 2;
}
dt {
  font-weight: 600;
}
dd {
  margin: 0;
}
</style>
