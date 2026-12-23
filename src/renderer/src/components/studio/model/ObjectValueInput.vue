<script setup lang="ts">
import { useObjectMessages } from '../../../composables/use-object-messages'
import type { ObjectEntry, ObjectField } from '../../../../../shared/studio/ecs-objects'
defineProps<{ f: ObjectField; entries: ObjectEntry[] }>()
const value = defineModel<string | undefined>()
const statuses = ['open', 'active', 'done'] as const
const t = useObjectMessages()
</script>
<template>
  <select v-if="f.kind === 'reference'" v-model="value">
    <option value="">{{ t.choose }}</option>
    <option v-for="row in entries.filter((e) => e.type === f.target)" :key="row.id" :value="row.id">
      {{ row.title }}
    </option>
  </select>
  <select v-else-if="f.kind === 'status'" v-model="value">
    <option value="">{{ t.choose }}</option>
    <option v-for="key in statuses" :key="key" :value="key">{{ t[key] }}</option>
  </select>
  <input v-else-if="f.kind === 'date'" type="date" v-model="value" />
  <input v-else v-model="value" :inputmode="f.kind === 'number' ? 'decimal' : 'text'" />
</template>
