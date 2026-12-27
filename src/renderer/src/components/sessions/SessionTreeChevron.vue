<script setup lang="ts">
/**
 * Die Pfeilspalte einer Zeile im Session-Baum (`SessionTreeRow.vue`), auch in der Liste der Work Items
 * (`AzureBacklogRow.vue`): der Pfeil auf- oder zugeklappt, leer bei einer Zeile ohne Kinder. Ein Klick darauf klappt die
 * Zeile (`SessionTree.vue` sucht `.chevron`).
 */
defineProps<{
  /** Der Pfad des Pfeils; fehlt bei einer Zeile ohne Kinder. */
  path: string | undefined
}>()
</script>

<template>
  <span class="chevron" aria-hidden="true">
    <svg v-if="path" class="icon" viewBox="0 0 20 20">
      <path :d="path" />
    </svg>
  </span>
</template>

<style scoped>
.chevron {
  display: grid;
  place-items: center;
  flex: none;
  width: 12px;
  color: var(--hidden);
}

.chevron .icon {
  flex: none;
  width: 12px;
  height: 12px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.45;
  stroke-linecap: round;
  stroke-linejoin: round;
}
</style>
