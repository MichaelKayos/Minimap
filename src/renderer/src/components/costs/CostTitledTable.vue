<script setup lang="ts">
/**
 * Gerüst der kleinen Tabellen einer Kostenseite (kosten/06, 07, 12): Überschrift, Tabelle mit der Namensspalte
 * vorn; die übrigen Köpfe (`head`), die Zeilen (Standard) und was darunter steht (`after`) liefert die Tabelle,
 * etwa `CostCountTable.vue` und `CostShareTable.vue`.
 */
import './cost-page.css'

defineProps<{ title: string; column: string }>()
defineSlots<{ head?(): unknown; default?(): unknown; after?(): unknown }>()
</script>

<template>
  <div>
    <h3>{{ title }}</h3>
    <table class="cost-table">
      <thead>
        <tr>
          <th scope="col">{{ column }}</th>
          <slot name="head" />
        </tr>
      </thead>
      <tbody>
        <slot />
      </tbody>
    </table>
    <slot name="after" />
  </div>
</template>
