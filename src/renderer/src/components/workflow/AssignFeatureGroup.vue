<script setup lang="ts">
/**
 * Eine Gruppe in „Features zuordnen“: „Ohne Epic“ offen als Abschnitt, jedes andere
 * Epic als Gruppe zum Aufklappen, „In <Epic> (n) · wechseln von dort“. Ohne
 * sichtbare Zeilen bleibt sie im DOM, nur versteckt.
 */
import type { Feature } from '../../../../shared/workflow/model'
import { useMessages } from '../../composables/use-i18n'
import type { AssignGroup } from '../../workflow/assign-features'
import AppIcon from '../ui/AppIcon.vue'
import AssignFeatureChoice from './AssignFeatureChoice.vue'

defineProps<{
  group: AssignGroup
  /** Die Zeilen, die die Suche zeigt (`shownInGroup`). */
  rows: readonly Feature[]
  checked: ReadonlySet<string>
  open: boolean
}>()
const emit = defineEmits<{ check: [id: string, on: boolean]; toggle: [event: Event] }>()

const t = useMessages()
</script>

<template>
  <div v-if="!group.epic" v-show="rows.length" class="choice-group-wrap" role="group" :aria-label="group.title">
    <p class="choice-group">{{ group.title }} ({{ group.features.length }})</p>
    <AssignFeatureChoice
      v-for="feature in rows"
      :key="feature.id"
      :feature="feature"
      :checked="checked.has(feature.id)"
      @check="emit('check', feature.id, $event)"
    />
  </div>
  <details
    v-else
    v-show="rows.length"
    class="choice-group-wrap"
    role="group"
    :aria-label="t.workflow.epic.assign.inEpic(group.title)"
    :open="open"
    @toggle="emit('toggle', $event)"
  >
    <summary>
      <AppIcon name="right" class="chev" />
      {{ t.workflow.epic.assign.inEpic(group.title) }} ({{ group.features.length }})
      <span class="switch-note">· {{ t.workflow.epic.assign.switchHint }}</span>
    </summary>
    <AssignFeatureChoice
      v-for="feature in rows"
      :key="feature.id"
      :feature="feature"
      :checked="checked.has(feature.id)"
      @check="emit('check', feature.id, $event)"
    />
  </details>
</template>

<style scoped>
.switch-note {
  font-weight: 400;
}
</style>
