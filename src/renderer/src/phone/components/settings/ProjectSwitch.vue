<script setup lang="ts">
/** Der Projektumschalter: welches Projekt dieses Gerät zeigt. Ein geschlossenes öffnet der Rechner, wenn man es wählt. */
import { computed } from 'vue'
import { usePhone } from '../../composables/use-phone'
import { useConnection } from '../../composables/use-connection'
import { useRemoteText } from '../../composables/use-remote-text'
import ComposerChoice from '../composer/ComposerChoice.vue'

const t = useRemoteText()
const { online } = useConnection()
const { projects } = usePhone()
const { known, open, closed, chosen, opening, problem, choose } = projects
/** Solange es aufgeht, steht schon das gewünschte da. */
const shown = computed(() => known.value?.find(({ id }) => id === opening.value) ?? chosen.value)
/** Gemerkt, aber am Rechner zu, etwa nach dessen Neustart. */
const reopen = computed(() => (opening.value ? undefined : chosen.value?.closed && chosen.value.id))
</script>

<template>
  <section v-if="known?.length">
    <ul class="rows">
      <li>
        <span>{{ t.project }}</span>
        <ComposerChoice
          :label="t.project"
          :value="shown?.id ?? ''"
          :shown="shown?.name ?? t.allProjects"
          :disabled="!online || !!opening"
          arrow
          @pick="choose"
        >
          <option value="">{{ t.allProjects }}</option>
          <option v-for="{ id, name } in open" :key="id" :value="id">{{ name }}</option>
          <optgroup v-if="closed.length" :label="t.projects.closed">
            <option v-for="{ id, name } in closed" :key="id" :value="id">{{ name }}</option>
          </optgroup>
        </ComposerChoice>
      </li>
    </ul>
    <p v-if="opening" class="help" role="status">{{ t.projects.opening }}</p>
    <p v-else-if="problem" class="help" role="alert">{{ t.projects.problem[problem] }}</p>
    <div v-if="reopen" class="closed">
      <span class="help">{{ t.projects.closed }}</span>
      <button type="button" class="button" :disabled="!online" @click="choose(reopen)">{{ t.projects.open }}</button>
    </div>
  </section>
</template>

<style scoped>
.help {
  color: var(--muted);
}

li,
.closed {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

/* Der Wert schließt mit der Kante der Zeilen darunter ab. */
li > :last-child {
  min-width: 0;
  margin-right: -6px;
  color: var(--text);
  font-size: var(--text-base);
}

li > span:first-child {
  flex: none;
}

li :deep(svg) {
  flex: none;
  width: 16px;
  height: 16px;
}
</style>
