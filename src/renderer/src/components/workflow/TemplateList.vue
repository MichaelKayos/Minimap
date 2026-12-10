<script setup lang="ts">
/**
 * Die Liste links im Reiter „Vorlagen“: ein Knopf je Vorlage mit Herkunft und
 * Standard, dazu eine neue, solange sie noch nicht gespeichert ist. Was ein
 * Klick öffnet, entscheidet der Reiter (`choose`).
 */
import { computed } from 'vue'
import type { SessionTemplate, TemplateEntry, TemplateFileOrigin } from '../../../../shared/workflow/templates'
import { useMessages } from '../../composables/use-i18n'
import { templateKey, type templateList } from '../../workflow/template-form'
import TemplateChip from './TemplateChip.vue'

const props = defineProps<{
  items: ReturnType<typeof templateList>
  /** Der Schlüssel des offenen Eintrags (`templateKey`). */
  selected: string | undefined
  /** Die neue Vorlage, solange sie offen und nicht gespeichert ist. */
  newItem: { name: string; origin: TemplateFileOrigin } | undefined
}>()
const emit = defineEmits<{ choose: [template: SessionTemplate] }>()

const t = useMessages()
const words = computed(() => t.value.workflow.templates.manage)
const picker = computed(() => t.value.workflow.templates.picker)

const itemEntries = (entries: readonly TemplateEntry[]): string =>
  entries.map((entry) => words.value.entryNames[entry]).join(', ')
const current = (template: SessionTemplate): true | undefined => props.selected === templateKey(template) || undefined
const offeredAt = (template: SessionTemplate): string =>
  template.entries.length ? itemEntries(template.entries) : words.value.offeredNowhere
</script>

<template>
  <ul class="template-list" aria-labelledby="templates-list-heading">
    <li v-for="item in items" :key="templateKey(item.template)">
      <button
        type="button"
        class="template-item"
        :aria-current="current(item.template)"
        @click="emit('choose', item.template)"
      >
        <span class="item-head">
          <span class="item-name">{{ item.template.name }}</span>
          <TemplateChip
            v-if="item.defaultFor.length"
            standard
            :title="words.defaultFor(itemEntries(item.defaultFor))"
            >{{ words.standard }}</TemplateChip
          >
          <TemplateChip :title="picker.originHint[item.template.origin]">{{
            picker.origin[item.template.origin]
          }}</TemplateChip>
        </span>
        <span class="item-line">
          {{ offeredAt(item.template) }}<template v-if="item.shadowed"> · {{ words.shadowed }}</template>
        </span>
      </button>
    </li>
    <li v-if="newItem">
      <button type="button" class="template-item" aria-current="true">
        <span class="item-head"
          ><span class="item-name">{{ newItem.name }}</span
          ><TemplateChip>{{ picker.origin[newItem.origin] }}</TemplateChip></span
        >
      </button>
    </li>
  </ul>
</template>

<style scoped>
.template-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.template-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: 100%;
  padding: 8px 10px;
  color: var(--text);
  font: inherit;
  text-align: left;
  background: none;
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  cursor: pointer;
}

.template-item:hover {
  background: var(--hover);
}

.template-item[aria-current='true'] {
  background: var(--selected);
  border-color: var(--line-strong);
}

.item-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 6px;
  min-width: 0;
}

.item-name {
  flex: 1 1 auto;
  min-width: 0;
  font-size: var(--text-m);
  font-weight: 600;
  overflow-wrap: anywhere;
}

.item-line {
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 1.4;
}
</style>
