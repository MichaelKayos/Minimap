<script setup lang="ts">
import type { ObjectType } from '../../../../../shared/studio/ecs-objects'
import { useObjectMessages } from '../../../composables/use-object-messages'
defineProps<{ current?: ObjectType | undefined; types: ObjectType[] }>()
const emit = defineEmits<{ select: [id: string] }>()
const t = useObjectMessages()
</script>
<template>
  <label v-if="current"
    >{{ t.type
    }}<select :value="current.id" @change="emit('select', ($event.target as HTMLSelectElement).value)">
      <option v-for="row in types" :key="row.id" :value="row.id">{{ row.title }}</option>
    </select></label
  >
</template>
