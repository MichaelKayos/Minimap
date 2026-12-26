<script setup lang="ts">
/** Woran der Abgleich eines Projekts gerade hängt. Wo alles stimmt, steht nichts; kein GitHub ist kein Fehler. */
import { computed } from 'vue'
import type { RemotePullList } from '../../../../../shared/remote/pulls'
import { useRemoteText } from '../../composables/use-remote-text'
import { syncAge } from '../../pulls/pull-list'

const props = defineProps<{ projects: RemotePullList['projects']; named: boolean }>()
const t = useRemoteText()
const lines = computed(() =>
  props.projects.flatMap((project) => {
    const { name, problem, fetchFailed } = project
    const { pulls } = t.value
    const words = [
      ...(fetchFailed ? [pulls.fetchFailed] : []),
      ...(problem && problem !== 'unsupported' ? [pulls.problem[problem]] : [])
    ]
    if (!words.length && syncAge(project) === undefined)
      words.push(problem === 'unsupported' ? pulls.noServer : pulls.neverSynced)
    return words.length ? [{ name, words }] : []
  })
)
</script>

<template>
  <ul v-if="lines.length" class="lines">
    <li v-for="line in lines" :key="line.name">
      <b v-if="named">{{ line.name }}</b>
      <span v-for="word in line.words" :key="word">{{ word }}</span>
    </li>
  </ul>
</template>

<style scoped>
.lines {
  margin: 0 0 4px;
  padding: 0;
  color: var(--muted);
  font-size: var(--text-m);
  list-style: none;
}

li {
  display: flex;
  flex-wrap: wrap;
  gap: 0 8px;
}
</style>
