<script setup lang="ts">
/**
 * Die Freigaben eines Arbeitsstands (M15, Ticket 54; D19, Spec „Geltungsdauer der
 * Agentenfreigaben“): Sessionfreigaben und dauerhafte Leserechte getrennt, je Agent und Konto,
 * jede einzeln widerrufbar. Ein Widerruf ist endgültig; widerrufene stehen mit ihrem Zustand als
 * Wort darunter. Abschnittsrechte und Bestätigungsregeln bleiben davon unberührt.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkContextStructureStore } from '../../stores/work-context-structure'
import { grantGroups } from '../../work-contexts/sections'
import WorkContextGrantGroup from './WorkContextGrantGroup.vue'

const props = defineProps<{ id: string }>()

const t = useMessages()
const structure = useWorkContextStructureStore()
const words = computed(() => t.value.workContextStructure.rights)
const grants = computed(() => structure.access[props.id]?.grants ?? [])
const scopes = computed(() => {
  const all = grants.value
  return [
    { scope: 'session' as const, title: words.value.sessions, groups: grantGroups(all, 'session') },
    { scope: 'durable' as const, title: words.value.durable, groups: grantGroups(all, 'durable') }
  ]
})
</script>

<template>
  <section class="grants">
    <h2>{{ words.grants }}</h2>
    <div v-for="scope in scopes" :key="scope.scope" class="scope" :data-scope="scope.scope">
      <h3>{{ scope.title }}</h3>
      <p v-if="!scope.groups.length" class="notice">{{ words.none }}</p>
      <WorkContextGrantGroup
        v-for="group in scope.groups"
        :key="`${group.agent}\n${group.account}`"
        :id="id"
        :group="group"
        :all="grants"
      />
    </div>
  </section>
</template>

<style scoped>
.grants {
  display: grid;
  gap: 10px;
}

.grants h2,
.grants h3 {
  margin: 0;
}

.grants h2 {
  font-size: var(--text-l);
}

.grants h3 {
  font-size: var(--text-base);
}

.scope {
  display: grid;
  gap: 6px;
}
</style>
