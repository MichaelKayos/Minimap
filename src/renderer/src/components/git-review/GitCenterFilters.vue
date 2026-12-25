<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import * as v from 'valibot'
import { historyScope, repositoryScope, type HistoryScope } from '../../../../shared/git/explore'
import { useGitCenterMessages } from '../../composables/use-git-center-messages'
import type { ReferenceCatalog } from '../../git-bar/center-references'
const props = defineProps<{ scope: HistoryScope; catalog: ReferenceCatalog }>()
const emit = defineEmits<{ apply: [value: HistoryScope]; compare: [] }>()
const messages = useGitCenterMessages()
const c = computed(() => messages.value.gitCenter)
const draft = ref({ ...props.scope })
const jump = ref('')
const invalid = ref(false)
watch(
  () => props.scope,
  (value) => {
    draft.value = { ...value }
    invalid.value = false
  }
)
function apply(value: HistoryScope) {
  invalid.value = !v.is(historyScope, value) || !!(value.since && value.until && value.since > value.until)
  if (!invalid.value) emit('apply', { ...value })
}
function changeRef(event: Event) {
  if (event.target instanceof HTMLSelectElement) apply({ ...props.scope, ref: event.target.value })
}
function go() {
  const value = jump.value.trim().toLowerCase()
  if (!/^[a-f0-9]{7,64}$/.test(value)) {
    invalid.value = true
    return
  }
  apply({ ...repositoryScope(), ref: value })
  jump.value = ''
}
const active = computed(() =>
  [props.scope.author, props.scope.subject, props.scope.path, props.scope.since, props.scope.until]
    .filter(Boolean)
    .join(' · ')
)
const extra = computed(
  () => props.scope.ref !== 'all' && props.scope.ref !== 'HEAD' && !props.catalog.names.includes(props.scope.ref)
)
const groups = computed(() =>
  [
    { label: c.value.local, items: props.catalog.local },
    { label: c.value.remote, items: props.catalog.remote },
    { label: c.value.tags, items: props.catalog.tags }
  ].filter((group) => group.items.length)
)
</script>
<template>
  <div class="filters">
    <button v-if="scope.skip" class="button small" @click="apply(scope)">
      {{ c.latest }} · {{ c.skipped(scope.skip) }}
    </button>
    <div class="line">
      <select :aria-label="c.view" :value="scope.ref" @change="changeRef">
        <option value="all">{{ c.all }}</option>
        <option value="HEAD">{{ c.head }}</option>
        <option v-if="extra" :value="scope.ref">{{ scope.ref }}</option>
        <optgroup v-for="group in groups" :key="group.label" :label="group.label">
          <option v-for="row in group.items" :key="row.ref" :value="row.ref">{{ row.label }}</option>
        </optgroup>
      </select>
      <button class="button small" @click="emit('compare')">{{ c.compare }}</button>
    </div>
    <details>
      <summary>{{ c.filter }} <small v-if="active">{{ active }}</small></summary>
      <form class="line" @submit.prevent="go">
        <input v-model="jump" :aria-label="c.jump" :placeholder="c.jump" required /><button class="button small">
          {{ c.go }}
        </button>
      </form>
      <form @submit.prevent="apply(draft)">
        <input v-model="draft.author" :placeholder="c.author" :aria-label="c.author" />
        <input v-model="draft.subject" :placeholder="c.subject" :aria-label="c.subject" />
        <input v-model="draft.path" :placeholder="c.path" :aria-label="c.path" />
        <label>{{ c.since }} <input type="date" v-model="draft.since" /></label>
        <label>{{ c.until }} <input type="date" v-model="draft.until" /></label>
        <div class="line">
          <button class="button small">{{ c.apply }}</button
          ><button type="button" class="button small" @click="apply(repositoryScope())">{{ c.clear }}</button>
        </div>
      </form>
      <p v-if="invalid" role="alert">{{ c.invalid }}</p>
    </details>
    <label
      ><input
        type="checkbox"
        :checked="scope.firstParent"
        @change="apply({ ...scope, firstParent: !scope.firstParent })"
      />{{ messages.gitBar.history.firstParent }}</label
    >
  </div>
</template>
<style scoped>
.filters {
  padding: 8px 12px 0;
}
.line,
label {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
input:not([type='checkbox']),
select {
  flex: 1;
  min-width: 72px;
  width: 100%;
  border: 1px solid var(--field-line);
  background: var(--inset);
  color: var(--text);
  border-radius: var(--radius-s);
  padding: 5px;
  font: inherit;
}
form {
  display: grid;
  gap: 6px;
  margin-block: 8px;
}
.filters summary,
.filters label {
  padding: 6px 0;
  border: 0;
  color: var(--muted);
}
</style>
