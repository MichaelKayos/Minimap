<script setup lang="ts">
/**
 * Der Kopf der Tabellen in der Übersicht der Sessions und Terminals: Name,
 * Status, Kontext, bei Sessions die letzte Aktivität, und die Aktionen.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'

defineProps<{ activity?: boolean }>()

const t = useMessages()
const words = computed(() => t.value.environment.view.sessionsLayout)
</script>

<template>
  <thead>
    <tr>
      <th scope="col">{{ words.name }}</th>
      <th scope="col" class="state">{{ words.status }}</th>
      <th scope="col" class="context">{{ words.context }}</th>
      <th v-if="activity" scope="col" class="activity">{{ words.activity }}</th>
      <th scope="col" class="actions"><span class="visually-hidden">{{ words.actions }}</span></th>
    </tr>
  </thead>
</template>

<!-- Dieselben Regeln wie die Tabelle: Breiten der Spalten und Aussehen des Kopfs. -->
<style scoped src="./overview-table.css"></style>
