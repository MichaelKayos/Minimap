<script setup lang="ts">
/** Der Entwurf einer Idee, so weit er steht: nur, was es schon gibt. */
import type { Idea } from './ideen'
import type { RemotePr } from './modell'
import { texte } from './texte'

defineProps<{ idea: Idea; pr: RemotePr | undefined }>()
</script>

<template>
  <div class="scroll" tabindex="0" :aria-label="texte.idea.draft">
    <p v-if="!idea.outcome" class="empty">{{ texte.idea.noDraft }}</p>
    <section v-else>
      <h2>{{ texte.idea.outcome }}</h2>
      <p>{{ idea.outcome }}</p>
    </section>
    <section v-if="idea.open.length">
      <h2>{{ texte.idea.open }}</h2>
      <ul class="rows">
        <li v-for="item in idea.open" :key="item.subject" class="decision">{{ item.subject }}</li>
      </ul>
    </section>
    <section v-if="idea.decisions.length">
      <h2>{{ texte.idea.decisions }}</h2>
      <ol class="rows">
        <li v-for="item in idea.decisions" :key="item.topic" class="decision">
          <span class="quiet">{{ item.topic }}</span
          ><span>{{ item.answer }}</span>
        </li>
      </ol>
    </section>
    <section v-if="idea.tickets.length">
      <h2>{{ texte.ticketsHeading }}</h2>
      <ol class="rows">
        <li v-for="ticket in idea.tickets" :key="ticket" class="decision">{{ ticket }}</li>
      </ol>
    </section>
  </div>
</template>

<style scoped>
section > p {
  margin: 0;
}

.decision {
  display: grid;
  gap: 2px;
  padding: 10px 0;
}

.quiet {
  color: var(--muted);
  font-size: var(--text-m);
}
</style>
