<script setup lang="ts">
/** Die laufenden Sessions eines Pull Requests; ein Tipp öffnet sie. */
import type { RemoteRow } from '../../../../../shared/remote'
import { useRemoteText } from '../../composables/use-remote-text'
import SessionRow from '../sessions/SessionRow.vue'

defineProps<{ sessions: RemoteRow[] }>()
defineEmits<{ open: [row: RemoteRow] }>()
const t = useRemoteText()
</script>

<template>
  <section>
    <h2>{{ t.pulls.sessions }}</h2>
    <ul class="rows">
      <li v-for="row in sessions" :key="row.id">
        <SessionRow :row="row" stated @open="$emit('open', row)" />
      </li>
    </ul>
  </section>
</template>
