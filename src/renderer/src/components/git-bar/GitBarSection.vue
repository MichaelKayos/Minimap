<script setup lang="ts">
/**
 * Ein Abschnitt der Git-Leiste (git/06): Kopf zum Zuklappen mit Zahl, rechts
 * daneben Platz für Knöpfe (`actions`, etwa „Nur Branch-Linie“, später „Stash
 * anlegen“), darunter der Inhalt. Zugeklappt merkt sich der Store je Ordner.
 */
import { computed } from 'vue'
import { useGitBarStore, type GitBarSection } from '../../stores/git-bar'
import AppIcon from '../ui/AppIcon.vue'

const props = defineProps<{ section: GitBarSection; title: string; count?: number | undefined }>()

const bar = useGitBarStore()
const open = computed(() => !bar.collapsed.includes(props.section))
const bodyId = computed(() => `git-bar-${props.section}`)
</script>

<template>
  <section class="git-section" :aria-label="title">
    <div class="section-head">
      <button
        type="button"
        class="section-toggle"
        :aria-expanded="open"
        :aria-controls="bodyId"
        @click="bar.toggleSection(section)"
      >
        <AppIcon name="right" />
        <span>{{ title }}</span>
        <span v-if="count !== undefined" class="count">{{ count }}</span>
      </button>
      <slot name="actions"></slot>
    </div>
    <div v-if="open" :id="bodyId">
      <slot></slot>
    </div>
  </section>
</template>

<style scoped>
.section-head {
  display: flex;
  align-items: center;
  gap: 4px;
  min-height: 30px;
  margin: 6px 0 0;
  padding: 0 4px 0 8px;
}

.section-toggle {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 6px;
  min-width: 0;
  height: 28px;
  padding: 0 6px;
  color: var(--muted);
  background: none;
  border: 0;
  border-radius: var(--radius-s);
  font-size: var(--text-s);
  font-weight: 600;
  text-align: left;
  cursor: pointer;
}

.section-toggle:hover {
  color: var(--text);
  background: var(--hover);
}

.section-toggle:focus-visible {
  outline-offset: -2px;
}

.section-toggle .ui-icon {
  width: 12px;
  height: 12px;
  transform: rotate(90deg);
  transition: transform 0.12s ease-out;
}

.section-toggle[aria-expanded='false'] .ui-icon {
  transform: none;
}

.count {
  color: var(--hidden);
  font-weight: 400;
  font-variant-numeric: tabular-nums;
}

@media (prefers-reduced-motion: reduce) {
  .section-toggle .ui-icon {
    transition: none;
  }
}
</style>
