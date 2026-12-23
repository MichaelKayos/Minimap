<script setup lang="ts">
import { computed } from 'vue'
import { currentLanguage } from '../../../composables/use-i18n'
import { useProductMessages } from '../../../composables/use-product-messages'
import type { StudioInventory } from '../../../../../shared/studio/inventory'
import { otherConsumers, type inventoryEntries } from '../../../studio/model-inventory'
const props = defineProps<{ item: ReturnType<typeof inventoryEntries>[number]; snapshot: StudioInventory }>()
const messages = useProductMessages()
const t = computed(() => messages.value.activity)
const registration = computed(() => props.item.registration)
const lifetime = computed(() => props.item.registration ?? props.item.watcher)
const watcher = computed(() => props.item.watcher)
const others = computed(() => (watcher.value ? otherConsumers(props.snapshot.watchers, watcher.value, t.value) : []))
const time = (stamp: number) => new Date(stamp).toLocaleString(currentLanguage())
const watchFields = computed(() => {
  const row = watcher.value
  if (!row) return []
  const labels = t.value
  const fields: { name: string; value: string | number }[] = []
  if (row.hub !== undefined) fields.push({ name: labels.watcher, value: row.hub })
  if (row.keep || row.skip) fields.push({ name: labels.condition, value: labels.rules(row.keep ?? 0, row.skip ?? 0) })
  if (row.depth !== undefined) fields.push({ name: labels.depth, value: row.depth })
  const last = row.last ? labels[row.last.kind] + ' · ' + time(row.last.at) : labels.none
  fields.push({ name: labels.event, value: last })
  return fields
})
</script>
<template>
  <article :aria-label="messages.details">
    <h4>{{ item.name }}</h4>
    <dl>
      <dt>{{ messages.origin }}</dt>
      <dd>{{ t[item.group] }}</dd>
      <dt>{{ messages.itemCode }}</dt>
      <dd>{{ item.key }}</dd>
      <dt>{{ messages.status }}</dt>
      <dd>{{ item.state }}</dd>
      <template v-if="lifetime">
        <dt>{{ t.owner }}</dt>
        <dd>{{ watcher ? item.name : item.kind }}</dd>
        <template v-if="item.activeCount !== undefined">
          <dt>{{ t.activeByOwner }}</dt>
          <dd>{{ item.activeCount }}</dd>
        </template>
        <dt>{{ t.since }}</dt>
        <dd>{{ time(lifetime.started) }}</dd>
        <template v-if="lifetime.ended !== undefined">
          <dt>{{ t.until }}</dt>
          <dd>{{ time(lifetime.ended) }}</dd>
        </template>
      </template>
      <template v-if="registration">
        <dt>{{ t.condition }}</dt>
        <dd>{{ item.condition }}</dd>
        <dt>{{ t.deliveries }}</dt>
        <dd>{{ registration.deliveries }}</dd>
        <dt>{{ t.event }}</dt>
        <dd>{{ registration.last === undefined ? t.none : time(registration.last) }}</dd>
      </template>
      <template v-for="field in watchFields" :key="field.name">
        <dt>{{ field.name }}</dt>
        <dd>{{ field.value }}</dd>
      </template>
    </dl>
    <template v-if="watcher && watcher.hub !== undefined && watcher.ended === undefined">
      <strong>{{ t.others }}</strong>
      <p>{{ others.join(', ') || t.none }}</p>
    </template>
  </article>
</template>
<style scoped>
h4 {
  margin: 0;
  font-size: var(--text-l);
}
dt,
p {
  color: var(--muted);
}
article {
  padding: 12px;
}
dl {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
  gap: 10px;
}
dd {
  margin: 0;
}
</style>
