<script setup lang="ts">
import { computed, ref } from 'vue'
import { useHarnessMessages } from '../../composables/use-harness-messages'
import { searchSize, type SearchPage, type TurnHit } from '../../../../shared/harness/search'
import { currentLocale } from '../../composables/use-i18n'
const props = defineProps<{
  page: SearchPage
  caption: string
  names: Map<string, string>
  loading: boolean
  offset: number
}>()
defineEmits<{ inspect: [hit: TurnHit, event: MouseEvent]; move: [delta: number] }>()
const reveal = ref(false)
const messages = useHarnessMessages()
const c = computed(() => messages.value.harnessDetails)

const rows = computed(() =>
  props.page.hits.map((hit) => ({
    hit,
    name: props.names.get(hit.session) ?? hit.session,
    date: hit.at == null ? c.value.undated : new Date(hit.at).toLocaleString(currentLocale()),
    label: hit.section === 'diff' ? (hit.verified ? c.value.verified : c.value.pathOnly) : c.value[hit.section],
    file: reveal.value ? hit.path : undefined,
    before: reveal.value ? hit.previous : undefined
  }))
)
</script>
<template>
  <div class="match-heading">
    <strong>{{ caption }} · {{ page.total }}</strong>
    <label><input type="checkbox" v-model="reveal" /> {{ c.revealPaths }}</label>
  </div>
  <p v-if="!rows.length">{{ c.nothing }}</p>
  <button v-for="(row, i) in rows" :key="i" class="hit-row" @click="$emit('inspect', row.hit, $event)">
    <time>{{ row.date }}</time>
    <span
      ><b>{{ row.name }}</b> · {{ c.turn }} {{ row.hit.ordinal }}
      <small v-if="row.file">{{ row.file }}</small>
      <small v-if="row.before">{{ c.renamedFrom }} · {{ row.before }}</small>
    </span>
    <span>{{ row.label }}</span>
  </button>
  <div class="pager" v-if="page.total > searchSize">
    <button class="button small" :disabled="!offset || loading" @click="$emit('move', -searchSize)">
      {{ c.newer }}
    </button>
    <button
      class="button small"
      :disabled="offset + searchSize >= page.total || loading"
      @click="$emit('move', searchSize)"
    >
      {{ c.older }}
    </button>
  </div>
</template>
<style scoped>
p,
small,
time {
  color: var(--muted);
  line-height: 1.55;
}
small {
  display: block;
  font: var(--text-s) var(--mono);
  margin-top: 5px;
}
.match-heading,
.pager {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin: 22px 0 10px;
}
.hit-row {
  display: grid;
  grid-template-columns: minmax(110px, 22%) 1fr minmax(110px, 23%);
  gap: 10px;
  align-items: center;
  width: 100%;
  border: 0;
  border-top: 1px solid var(--line);
  background: transparent;
  padding: 14px 6px;
  color: inherit;
  text-align: left;
  overflow-wrap: anywhere;
  cursor: pointer;
  font: inherit;
}
.hit-row:hover,
.hit-row:focus-visible {
  background: var(--hover);
}
.hit-row span:last-child {
  color: var(--accent);
  text-align: right;
}
@container (max-width:620px) {
  .hit-row {
    grid-template-columns: 1fr auto;
  }
  .hit-row time {
    grid-column: 1/-1;
  }
}
</style>
