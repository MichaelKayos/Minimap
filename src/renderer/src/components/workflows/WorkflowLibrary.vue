<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { filteredEntries, libraryTemplates, type LibraryFilter, type Entry } from '../../workflows/library'
import { workflowPreview } from '../../../../shared/workflows/preview'
import { useSettingsStore } from '../../stores/settings'
import { useWorkflowSkillsStore } from '../../stores/workflow-skills'
import { skillEntries } from '../../workflows/skill-dialog'
import WorkflowCard from './WorkflowCard.vue'
import AppIcon from '../ui/AppIcon.vue'

const props = defineProps<{ items: Entry[] }>()
const emit = defineEmits<{ open: [file: string]; menu: [file: string]; create: [id: string]; refresh: [] }>()
const t = useMessages()
const l = computed(() => t.value.workflows.library)
const settings = useSettingsStore()
const skills = useWorkflowSkillsStore()
const newest = computed(() => new Set(skillEntries(props.items).map((entry) => entry.file)))
const skillOf = (entry: Entry) => (newest.value.has(entry.file) ? skills.rows[entry.id] : undefined)
const layout = computed(() => settings.values.workflowLibraryLayout)
const query = ref('')
const filter = ref<LibraryFilter>('active')
const templates = ref(false)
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
    <button class="button quiet" :aria-pressed="!templates" @click="templates = false">{{ l.definitions }}</button>
    <button class="button quiet" data-tab="templates" :aria-pressed="templates" @click="templates = true">
      {{ l.templates }}
    </button>
  </div>
  <div class="bar">
    <label class="search"
      ><AppIcon name="search" /><input v-model="query" type="search" :placeholder="l.search" :aria-label="l.search"
    /></label>
    <select v-if="!templates" v-model="filter" :aria-label="l.filter">
      <option value="active">{{ l.all }}</option>
      <option value="published">{{ l.published }}</option>
      <option value="draft">{{ l.drafts }}</option>
      <option value="archived">{{ l.archived }}</option>
    </select>
    <div class="segments segmented" role="group" :aria-label="l.layout">
      <button
        v-for="mode of ['gallery', 'list'] as const"
        :key="mode"
        :aria-label="l[mode]"
        :title="l[mode]"
        :aria-pressed="layout === mode"
        @click="settings.set('workflowLibraryLayout', mode)"
      >
        <AppIcon :name="mode === 'gallery' ? 'cards' : 'list'" />
      </button>
    </div>
    <button class="button quiet" @click="$emit('refresh')">{{ l.refresh }}</button>
  </div>
  <div v-if="!rows.length" class="empty">
    <p>{{ emptyText }}</p>
    <button v-if="filtered" class="button" @click="reset">{{ l.reset }}</button>
    <button v-else-if="!templates" class="button" @click="templates = true">
      {{ l.templates }}<AppIcon name="right" />
    </button>
  </div>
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
<style scoped>
.tabs,
.bar,
.segments,
.search {
  display: flex;
  align-items: center;
}
.tabs {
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
.bar {
  margin: 16px 0;
  gap: 8px;
  flex-wrap: wrap;
}
.search {
  position: relative;
  flex: 1;
  min-width: 12rem;
}
.search :deep(svg) {
  position: absolute;
  left: 10px;
  color: var(--muted);
}
.search input {
  padding-left: 34px;
  width: min(100%, 360px);
}
.segments button {
  padding: 4px 8px;
}
.gallery {
  display: grid;
  gap: 14px;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 252px), 1fr));
}
.empty {
  text-align: center;
  color: var(--muted);
  padding: 44px 12px;
}
.load {
  display: flex;
  margin: 14px auto;
}
</style>
