<script setup lang="ts">
/** Ein Work Item in der Liste (azure-devops/05). Seine Texte stammen aus Dateien des Repositorys und bleiben Text. */
import type { BacklogRow } from '../../azure-devops/backlog-tree'
import { useAzureMessages } from '../../composables/use-azure-messages'
import SessionTreeChevron from '../sessions/SessionTreeChevron.vue'

defineProps<{ row: BacklogRow; tabStop: boolean }>()
const t = useAzureMessages()
</script>

<template>
  <li
    role="treeitem"
    class="row"
    :class="{ context: row.context }"
    :style="{ '--level': row.level - 1 }"
    :aria-level="row.level"
    :aria-posinset="row.position"
    :aria-setsize="row.size"
    :aria-expanded="row.expanded"
    :tabindex="tabStop ? 0 : -1"
    :data-key="row.node.key"
  >
    <span class="toggle"
      ><SessionTreeChevron :path="row.count ? (row.expanded ? 'm5 8 5 5 5-5' : 'm8 5 5 5-5 5') : undefined"
    /></span>
    <span class="type">{{ row.item.type }}</span>
    <span class="name"
      ><span class="id">{{ row.item.id }}</span> {{ row.item.title }}
      <small v-if="row.expanded === false">{{ row.count }}</small></span
    >
    <span class="side"
      ><span v-if="row.outside">{{ t.azureDevOps.outside }}</span
      ><span v-if="row.item.edited">{{ t.azureDevOps.edited }}</span
      ><span v-if="row.item.assigned">{{ row.item.assigned }}</span
      ><span class="state">{{ row.item.state }}</span></span
    >
  </li>
</template>

<style scoped>
.row {
  display: flex;
  align-items: baseline;
  gap: 8px;
  /* Tiefer als 12 Ebenen rückt nichts mehr ein: Der Titel behält Platz. */
  padding: 7px 8px 7px calc(4px + min(var(--level), 12) * 20px);
  border-top: 1px solid var(--line);
  cursor: pointer;
  /* Bis zu 2.000 Zeilen: Was nicht zu sehen ist, kostet kein Layout. */
  content-visibility: auto;
  contain-intrinsic-size: auto 36px;
}
.row:hover {
  background: var(--hover);
}
.row:focus-visible {
  outline-offset: -2px;
}
.row.context .name {
  color: var(--muted);
}
.toggle {
  align-self: center;
  padding: 4px;
}
.type {
  flex: none;
  max-width: 40%;
  overflow-wrap: anywhere;
  color: var(--muted);
  font-size: var(--text-s);
}
.name {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}
.id {
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
.name small,
.side {
  color: var(--muted);
  font-size: var(--text-s);
}
.side {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 2px 14px;
  max-width: 45%;
  overflow-wrap: anywhere;
}
.state {
  min-width: 64px;
  color: var(--text);
}
@container (max-width: 640px) {
  .row {
    flex-wrap: wrap;
  }
  .name {
    flex-basis: 60%;
  }
  .side {
    justify-content: flex-start;
    width: 100%;
    max-width: none;
    padding-left: 28px;
  }
}
</style>
