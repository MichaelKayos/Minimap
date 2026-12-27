<script setup lang="ts">
/** Die Freigaben eines Agenten und Kontos in einem Arbeitsstand, jede einzeln widerrufbar (M15, Ticket 54). */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useWorkContextStructureStore } from '../../stores/work-context-structure'
import { formatWhen } from '../../util/format'
import { canLast, type GrantGroup } from '../../work-contexts/sections'
import type { Grant } from '../../../../shared/work-contexts/access'

const props = defineProps<{ id: string; group: GrantGroup; all: readonly Grant[] }>()

const t = useMessages()
const structure = useWorkContextStructureStore()
const words = computed(() => t.value.workContextStructure.rights)
const active = (grant: Grant): boolean => grant.revoked === undefined
const who = computed(() => `${props.group.agent} · ${props.group.account}`)
</script>

<template>
  <div class="account">
    <b>{{ who }}</b>
    <ul>
      <li v-for="grant in group.grants" :key="grant.id">
        <span>
          <template v-if="grant.session">{{ words.session(grant.session) }} · </template>
          {{ words.uses[grant.use] }} · {{ formatWhen(grant.created) }} ·
          <strong>{{ active(grant) ? words.states.active : words.states.revoked }}</strong>
        </span>
        <button
          v-if="grant.session && canLast(all, grant)"
          type="button"
          class="button small"
          :aria-label="words.lastFor(who)"
          @click="structure.grantDurable(id, grant.session)"
        >
          {{ words.last }}
        </button>
        <button
          v-if="active(grant)"
          type="button"
          class="button small"
          :aria-label="words.revokeFor(who)"
          @click="structure.revoke(id, grant.id)"
        >
          {{ words.revoke }}
        </button>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.account {
  display: grid;
  gap: 6px;
}

.account ul {
  display: grid;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.account li {
  display: flex;
  gap: 10px;
  align-items: center;
  color: var(--muted);
  font-size: var(--text-s);
}

.account strong {
  color: var(--text);
  font-weight: inherit;
}
</style>
