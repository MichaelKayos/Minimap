<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { filteredEntries, libraryTemplates, type LibraryFilter } from '../../workflows/library'
import type { Entry } from '../../../../shared/workflows/autopilots/library'
import { workflowPreview } from '../../../../shared/workflows/preview'
import { useSettingsStore } from '../../stores/settings'
import { useWorkflowSkillsStore } from '../../stores/workflow-skills'
import { skillEntries } from '../../workflows/skill-dialog'
import { texts } from '../../workflows/autopilots/texts'
import AutopilotList from './autopilots/AutopilotList.vue'
import LibraryBar from './LibraryBar.vue'
import LibraryEmpty from './LibraryEmpty.vue'
import WorkflowCard from './WorkflowCard.vue'

const props = defineProps<{ items: Entry[] }>()
const emit = defineEmits<{ open: [file: string]; menu: [file: string]; create: [id: string]; refresh: [] }>()
const t = useMessages()
const l = computed(() => t.value.workflows.library)
const settings = useSettingsStore()
const skills = useWorkflowSkillsStore()
const newest = computed(() => new Set(skillEntries(props.items).map((entry) => entry.file)))
const skillOf = (entry: Entry) => (newest.value.has(entry.file) ? skills.rows[entry.id] : undefined)
const autopilotsTitle = computed(() => texts().title)
const layout = computed(() => settings.values.workflowLibraryLayout)
const query = ref('')
const filter = ref<LibraryFilter>('active')
const tab = ref<'definitions' | 'templates' | 'autopilots'>('definitions')
const templates = computed(() => tab.value === 'templates')
const limit = ref(36)
const examples = computed(() =>
  libraryTemplates(l.value).map((d) => ({
    file: d.id,
    id: d.id,
    name: d.name,
    preview: workflowPreview(d),
    archived: false,
    revision: ''
  }))
)
const rows = computed(() =>
  filteredEntries(
    templates.value ? examples.value : props.items,
    query.value,
    templates.value ? 'active' : filter.value
  )
)
watch([templates, filter, query], () => {
  limit.value = 36
})
const filtered = computed(() => !!query.value || filter.value !== 'active')
const emptyText = computed(() =>
  props.items.length || templates.value || filtered.value ? l.value.none : t.value.workflows.empty
)
function choose(entry: Entry) {
  if (templates.value) emit('create', entry.id)
  else emit('open', entry.file)
}
function reset() {
  query.value = ''
  filter.value = 'active'
}
</script>
<template>
  <div class="tabs">
    <button class="button quiet" :aria-pressed="tab === 'definitions'" @click="tab = 'definitions'">
      {{ l.definitions }}
    </button>
    <button class="button quiet" data-tab="templates" :aria-pressed="templates" @click="tab = 'templates'">
      {{ l.templates }}
    </button>
    <button class="button quiet" data-tab="autopilots" :aria-pressed="tab === 'autopilots'" @click="tab = 'autopilots'">
      {{ autopilotsTitle }}
    </button>
  </div>
  <AutopilotList v-if="tab === 'autopilots'" @definitions="tab = 'definitions'" />
  <template v-else>
    <LibraryBar v-model:query="query" v-model:filter="filter" :templates="templates" @refresh="$emit('refresh')" />
    <LibraryEmpty
      v-if="!rows.length"
      :text="emptyText"
      :filtered="filtered"
      :templates="templates"
      @reset="reset"
      @templates="tab = 'templates'"
    />
    <div v-else :class="layout">
      <WorkflowCard
        v-for="entry in rows.slice(0, limit)"
        :key="entry.file"
        :layout="layout"
        :templates="templates"
        :entry="entry"
        :skill="skillOf(entry)"
        @open="choose(entry)"
        @menu="$emit('menu', $event)"
      />
    </div>
    <button v-if="rows.length > limit" class="button load" @click="limit += 36">{{ l.moreEntries }}</button>
  </template>
</template>
<style scoped>
.tabs {
  display: flex;
  align-items: center;
  gap: 4px;
  border-bottom: 1px solid var(--line);
}
.tabs .button {
  border-radius: 0;
  border-bottom: 2px solid transparent;
  padding-bottom: 10px;
}
.tabs [aria-pressed='true'] {
  border-bottom-color: var(--accent);
  color: var(--accent);
}
.gallery {
  display: grid;
  gap: 14px;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 252px), 1fr));
}
.load {
  display: flex;
  margin: 14px auto;
}
</style>
