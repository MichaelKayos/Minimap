<script setup lang="ts">
/** „Gruppieren“ der Kacheln und Listen nach Anbieter, Art oder Status (`filters.group`). */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useSessionFilters } from '../../stores/session-filters'

const filters = useSessionFilters()
const t = useMessages()
const words = computed(() => t.value.sessionFilters)
</script>

<template>
  <label
    >{{ words.group
    }}<select v-model="filters.group">
      <option value="default">{{ words.original }}</option>
      <option value="provider">{{ words.provider }}</option>
      <option value="kind">{{ words.kind }}</option>
      <option value="status">{{ words.state }}</option>
    </select></label
  >
</template>
