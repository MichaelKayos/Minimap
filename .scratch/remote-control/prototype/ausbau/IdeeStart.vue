<script setup lang="ts">
/** Der Anfang: Ideen, die noch im Gespräch sind, und am unteren Rand das Eingabefeld für die nächste. */
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import { statusClass } from '@src/renderer/src/sessions/status'
import { useRemote } from './steuerung'
import IdeeComposer from './IdeeComposer.vue'

const { route, go, talking, ideaStatus, texte } = useRemote()
</script>

<template>
  <header class="top">
    <h1>{{ texte.idea.heading }}</h1>
    <button v-if="route.idea" type="button" class="button wide" @click="go({ tab: 'idea' })">
      <AppIcon name="plus" />{{ texte.idea.another }}
    </button>
  </header>
  <div class="scroll">
    <section v-if="talking.length">
      <h2>{{ texte.idea.talking }}</h2>
      <ul class="rows">
        <li v-for="idea in talking" :key="idea.id">
          <button
            type="button"
            class="row-button"
            :aria-current="route.idea === idea.id || undefined"
            @click="go({ tab: 'idea', idea: idea.id })"
          >
            <span class="row-title">{{ idea.title }}</span>
            <span v-if="idea.open[0] && !idea.thinking" class="stand">{{ idea.open[0].subject }}</span>
            <span class="row-meta"
              ><span class="parts"
                ><span class="status-label" :class="statusClass(ideaStatus(idea).status)"
                  ><span class="status-dot" /><span class="status-word">{{ ideaStatus(idea).word }}</span></span
                ><span>{{ idea.project }}</span></span
              ><span v-if="idea.pr" class="end">#{{ idea.pr }}</span></span
            >
          </button>
        </li>
      </ul>
    </section>
  </div>
  <IdeeComposer class="narrow" />
</template>

<style scoped>
.wide {
  flex: none;
}

.stand {
  display: block;
  margin-top: 2px;
  font-size: var(--text-m);
}
</style>
