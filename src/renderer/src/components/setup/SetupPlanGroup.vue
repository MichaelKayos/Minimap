<script setup lang="ts">
import { useMessages } from '../../composables/use-i18n'
import type { SetupGroup } from '../../setup/plan-groups'
import SetupPlanList from './SetupPlanList.vue'

/** Eine Gruppe im Plan von „Projekt einrichten“: Zweck, Zahl, Hinweis und ihre Zeilen. */
defineProps<{ group: SetupGroup }>()
const t = useMessages()
</script>

<template>
  <section class="group" :aria-labelledby="`setup-group-${group.id}`">
    <header class="group-heading">
      <h2 :id="`setup-group-${group.id}`">{{ t.setup.dialog.groups[group.id].title }}</h2>
      <span class="group-count">{{ t.setup.dialog.groupCount(group.created, group.extended) }}</span>
    </header>
    <p class="group-hint">{{ t.setup.dialog.groups[group.id].hint }}</p>
    <SetupPlanList :rows="group.rows" :templates="group.templates" />
  </section>
</template>

<style scoped>
.group {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 12px 14px 12px;
}

/* Die Gruppen durch Linien getrennt, nicht als Karten; die Linie über „Bleibt“ zieht der Dialog. */
.group + .group {
  border-top: 1px solid var(--line);
}

.group-heading {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}

.group-heading h2 {
  margin: 0;
  color: var(--text);
  font-size: var(--text-base);
  font-weight: 650;
}

.group-count {
  flex-shrink: 0;
  color: var(--muted);
  font-size: var(--text-m);
  font-variant-numeric: tabular-nums;
}

.group-hint {
  margin: 0 0 8px;
  color: var(--muted);
  font-size: var(--text-m);
  line-height: 1.45;
}
</style>
