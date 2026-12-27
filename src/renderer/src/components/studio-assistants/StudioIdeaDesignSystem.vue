<script setup lang="ts">
/**
 * Die Wahl des Designsystems für eine Idee (design-systems/11, D12, D20): eine
 * Auswahl mit Standard und „Kein Designsystem“, darunter „Designsystem zu groß
 * (n / 24 KB)“ oder „Tokens ungültig“; dann entsteht nichts.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useStudioIdeasStore } from '../../stores/studio-assistants/studio-ideas'

const store = useStudioIdeasStore()
const t = useMessages()
const design = computed(() => t.value.studio.designSystems.idea)
const designProblem = computed(() => {
  const problem = store.designProblem
  if (!problem) return undefined
  return problem.kind === 'too-large'
    ? design.value.tooLarge(problem.size, problem.limit)
    : t.value.studio.designSystems.invalid
})
</script>

<template>
  <div class="idea-design">
    <label for="idea-design-system">{{ design.designSystem }}</label>
    <select id="idea-design-system" v-model="store.designSystem" :disabled="store.pending" data-idea-design-system>
      <option v-for="option in store.designOptions" :key="option.id" :value="option.id" :disabled="option.invalid">
        {{ option.name }}{{ option.isDefault ? design.defaultSuffix : ''
        }}{{ option.invalid ? design.invalidSuffix : '' }}
      </option>
      <option :value="null">{{ design.none }}</option>
    </select>
    <p v-if="designProblem" class="design-problem" role="status" data-idea-design-problem>{{ designProblem }}</p>
  </div>
</template>

<style scoped>
/* Die drei Teile stehen im Raster des Formulars, wie seine anderen Felder. */
.idea-design {
  display: contents;
}
select {
  width: 100%;
}
p {
  margin: 0;
  font-size: inherit;
}
.design-problem {
  color: var(--red);
  font-weight: 600;
}
</style>
