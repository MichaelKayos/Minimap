<script setup lang="ts">
/**
 * Die Diffs des Dialogs „Als Skill speichern …“ (workflows/32, F5): einer je Inhalt, überschrieben mit den Pfaden aller
 * gewählten Ziele, die ihn bekommen; gleicher Inhalt in beiden Zielen steht einmal. Lange gleiche Läufe sind gefaltet.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { SkillDiffGroup } from '../../workflows/skill-dialog-view'
import DiffBody from '../ui/DiffBody.vue'

defineProps<{ groups: readonly SkillDiffGroup[] }>()
const t = useMessages()
const l = computed(() => t.value.workflows.skillDialog)
</script>
<template>
  <section v-for="group in groups" :key="group.paths.join()" class="skill-diff" :aria-label="group.paths.join(' · ')">
    <p class="paths">
      <code v-for="path in group.paths" :key="path">{{ path }}</code>
      <strong v-if="group.lost" class="lost">{{ l.lost }}</strong>
    </p>
    <p v-if="!group.changes.length" class="quiet">{{ l.noChanges }}</p>
    <div v-for="change in group.changes" :key="change.path" class="file">
      <p class="file-name"><code>{{ change.path }}</code> <span>{{ l.changes[change.change] }}</span></p>
      <DiffBody
        :label="l.diff(change.path)"
        :view="change.diff"
        :truncated="false"
        :failure="undefined"
        :words="{ binary: '', empty: l.noChanges, truncated: '' }"
        wrap
        fold
      />
    </div>
  </section>
</template>
<style scoped>
.skill-diff {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.lost {
  color: var(--text);
  font-weight: 600;
}
.paths {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  margin: 0;
}
code {
  font: var(--text-s) var(--mono);
  overflow-wrap: anywhere;
}
.paths code {
  color: var(--text);
  font-weight: 600;
}
.quiet,
.file-name span {
  color: var(--muted);
}
.quiet,
.file-name {
  margin: 0;
}
.file .diff {
  max-height: min(320px, 40vh);
}
</style>
