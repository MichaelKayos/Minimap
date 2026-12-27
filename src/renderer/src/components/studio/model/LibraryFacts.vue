<script setup lang="ts">
import type { ModelEntry } from '../../../studio/model-library'
import { useProductMessages } from '../../../composables/use-product-messages'
defineProps<{ current: ModelEntry; revision: number; technical: boolean }>()
const t = useProductMessages()
</script>
<template>
  <dl>
    <template v-if="technical"
      ><dt>{{ t.itemCode }}</dt>
      <dd><code>{{ current.id }}</code></dd></template
    >
    <dt>{{ t.version }}</dt>
    <dd>{{ current.version ?? (current.own ? revision : 1) }}</dd>
    <template v-if="current.id.endsWith(':assignTarget')">
      <dt>{{ t.input }}</dt>
      <dd>{{ t.targets }}</dd>
      <dt>{{ t.output }}</dt>
      <dd>{{ t.result }}</dd>
      <dt>{{ t.event }}</dt>
      <dd>{{ t.trigger }}</dd>
      <dt>{{ t.effect }}</dt>
      <dd>{{ t.impact }}</dd>
    </template>
    <template v-else-if="current.approval">
      <dt>{{ t.input }}</dt>
      <dd>{{ t.approvalInput }}</dd>
      <dt>{{ t.output }}</dt>
      <dd>{{ t.approvalOutput }}</dd>
      <dt>{{ t.event }}</dt>
      <dd>{{ t.approvalTrigger }}</dd>
      <dt>{{ t.effect }}</dt>
      <dd>{{ t.approvalEffect }}</dd>
    </template>
  </dl>
</template>
<style scoped>
dt {
  font-size: var(--text-s);
  color: var(--muted);
}
dd {
  line-height: 1.55;
}
dl {
  display: grid;
  grid-template-columns: minmax(85px, 23%) 1fr;
  gap: 10px 14px;
  margin: 20px 0;
}
dd {
  margin: 0;
}
</style>
