<script setup lang="ts">
import { computed } from 'vue'
import type { ExtraChange } from '../../../../shared/workflow/extra-changes'
import type { ExtraChanges } from '../../composables/use-extra-changes'
import { fileKey } from '../../git-bar/file-acceptance'
import { useMessages } from '../../composables/use-i18n'
const props = defineProps<{ extras: ExtraChanges }>()
defineEmits<{ diff: [item: ExtraChange] }>()
const t = useMessages()
const words = computed(() => t.value.workflow.extraChanges)
const accepted = computed(() => props.extras.items.filter((item) => item.decision === 'accept'))
const disabled = computed(() => !props.extras.ready || !!props.extras.busy)

function sourceLabel(item: ExtraChange) {
  const details = t.value.environment.worktree.details
  return item.source === 'open' ? details.uncommitted : details.files
}
function explanation(item: ExtraChange) {
  return item.explanation ?? words.value.missing
}
function choice(item: ExtraChange) {
  return item.decision === 'object' ? words.value.clear : words.value.object
}
function toggle(item: ExtraChange) {
  return props.extras.choose(item, item.decision === 'object' ? 'clear' : 'object')
}
</script>
<template>
  <section v-if="extras.items.length" class="extra-changes" :aria-label="t.workflow.review.reason.unassigned">
    <article v-for="item in extras.open" :key="fileKey(item)">
      <div>
        <code>{{ item.path }}</code> ·
        {{ sourceLabel(item) }}
        <strong v-if="item.decision === 'object'"> · {{ words.objected }}</strong>
        <p>{{ explanation(item) }}</p>
      </div>
      <div class="choices">
        <button type="button" class="button quiet extra-diff" @click="$emit('diff', item)">{{ words.diff }}</button>
        <button type="button" class="button quiet" :disabled="disabled" @click="toggle(item)">
          {{ choice(item) }}
        </button>
        <button type="button" class="button allow-extra" :disabled="disabled" @click="extras.choose(item, 'accept')">
          {{ words.allow }}
        </button>
      </div>
    </article>
    <p role="alert" v-if="extras.failed">{{ words.error }}</p>
    <details v-if="accepted.length">
      <summary>{{ words.accepted }} · {{ accepted.length }}</summary>
      <article v-for="item in accepted" :key="fileKey(item)">
        <div>
          <code>{{ item.path }}</code>
          <p>{{ explanation(item) }}</p>
        </div>
        <button type="button" class="button quiet" @click="$emit('diff', item)">{{ words.diff }}</button>
        <button type="button" class="button quiet" :disabled="disabled" @click="extras.choose(item, 'clear')">
          {{ words.undo }}
        </button>
      </article>
    </details>
  </section>
</template>
<style scoped>
article,
.choices {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}
article {
  justify-content: space-between;
  padding: 10px 0;
  border-bottom: 1px solid var(--line);
  overflow-wrap: anywhere;
}
article div {
  min-width: 0;
}
p {
  margin: 4px 0;
  color: var(--muted);
}
strong {
  color: var(--amber);
}
details {
  margin-top: 12px;
}
</style>
