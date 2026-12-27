<script setup lang="ts">
/**
 * Die `DESIGN.md` des Projekts, die noch kein Designsystem sind, unter den
 * Designsystemen als „Nicht eingerichtet“ (design-systems/05, D13):
 * „Einrichten“ am Knopf oder mit Enter bittet den Store um seinen Dialog.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useStudioDesignSystemsStore } from '../../stores/studio-design-systems'

const t = useMessages()
const store = useStudioDesignSystemsStore()
const unset = computed(() => store.snapshot.unset)
</script>

<template>
  <template v-if="unset.length">
    <h4 class="side-section unset-heading">{{ t.studio.designSystems.unset }}</h4>
    <ul class="side-items" :aria-label="t.studio.designSystems.unset">
      <li
        v-for="file in unset"
        :key="file.path"
        class="unset"
        tabindex="0"
        data-studio-design-unset
        :aria-label="t.studio.designSystems.setUpLabel(file.path)"
        @keydown.enter.prevent="store.requestSetup(file.path)"
      >
        <span class="path" :title="file.path">{{ file.path }}</span>
        <button
          type="button"
          class="button quiet set-up"
          tabindex="-1"
          data-design-systems-setup
          @click="store.requestSetup(file.path)"
        >
          {{ t.studio.designSystems.setUp }}
        </button>
      </li>
    </ul>
  </template>
</template>

<style scoped>
.unset-heading {
  margin-top: 0;
}

.unset {
  display: flex;
  gap: 6px;
  align-items: center;
  min-width: 0;
  padding: 1px 4px 1px 8px;
  border-radius: var(--radius-s);
}

.unset:hover {
  background: var(--hover);
}

.unset:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
}

.path {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: var(--muted);
  font-family: var(--mono);
  font-size: var(--text-s);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.set-up {
  flex: none;
  height: 24px;
  min-height: 0;
  padding: 0 6px;
}
</style>
