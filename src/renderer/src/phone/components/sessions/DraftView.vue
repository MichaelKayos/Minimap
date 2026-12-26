<script setup lang="ts">
/** Der Entwurf einer Idee, so weit er steht: nur, was es schon gibt. */
import { isEmpty, type RemoteDraft } from '../../../../../shared/remote/draft'
import { useRemoteText } from '../../composables/use-remote-text'
import ScreenContent from '../frame/ScreenContent.vue'

defineProps<{ draft: RemoteDraft }>()
const t = useRemoteText()
</script>

<template>
  <ScreenContent tabindex="0" role="region" :aria-label="t.idea.draft">
    <p v-if="isEmpty(draft)" class="empty">{{ t.idea.noDraft }}</p>
    <section v-if="draft.outcome">
      <h2>{{ t.idea.outcome }}</h2>
      <p class="outcome">{{ draft.outcome }}</p>
    </section>
    <section v-if="draft.open.length">
      <h2>{{ t.idea.open }}</h2>
      <ul class="rows">
        <li v-for="(item, index) in draft.open" :key="index">{{ item }}</li>
      </ul>
    </section>
    <section v-if="draft.decisions.length">
      <h2>{{ t.idea.decisions }}</h2>
      <ol class="rows">
        <li v-for="(item, index) in draft.decisions" :key="index">
          <span class="number">{{ index + 1 }}</span
          ><span class="decision"><small v-if="item.topic">{{ item.topic }}</small>{{ item.answer }}</span>
        </li>
      </ol>
    </section>
    <section v-if="draft.tickets.length">
      <h2>{{ t.idea.tickets }}</h2>
      <ol class="rows">
        <li v-for="(item, index) in draft.tickets" :key="index">
          <span class="number">{{ index + 1 }}</span><span>{{ item }}</span>
        </li>
      </ol>
    </section>
  </ScreenContent>
</template>

<style scoped>
.outcome {
  margin: 0;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

li {
  display: flex;
  gap: 12px;
  padding: 10px 0;
  overflow-wrap: anywhere;
}

.number {
  flex: none;
  min-width: 2ch;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
  text-align: right;
}

.decision {
  min-width: 0;
}

small {
  display: block;
  color: var(--muted);
  font-size: var(--text-m);
}
</style>
