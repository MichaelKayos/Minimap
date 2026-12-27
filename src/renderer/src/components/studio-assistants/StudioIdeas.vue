<script setup lang="ts">
import { computed, onMounted, useTemplateRef } from 'vue'
import { useResearchPoolStore } from '../../stores/studio-assistants/research-pool'
import { useStudioIdeasStore } from '../../stores/studio-assistants/studio-ideas'
import { useMessages } from '../../composables/use-i18n'
import StudioIdeaDesignSystem from './StudioIdeaDesignSystem.vue'
import StudioIdeaResults from './StudioIdeaResults.vue'
import AppIcon from '../ui/AppIcon.vue'

const pool = useResearchPoolStore()
const store = useStudioIdeasStore()
const t = useMessages()
const words = computed(() => t.value.studioAssistants.ideas)
const input = useTemplateRef('input')
const action = computed(() => {
  if (store.error) return words.value.retry
  return store.current ? words.value.next : words.value.create
})
/** Senden geht mit Text und ohne Problem mit dem Designsystem (D12, D20). */
const canSubmit = computed(() => !!store.draft.trim() && !store.designProblem)
function add(text: string): void {
  store.draft = store.draft ? store.draft + '\n' + text : text
  input.value?.focus()
}
onMounted(() => input.value?.focus())
</script>

<template>
  <section class="ideas" :aria-label="words.heading">
    <header>
      <h3>{{ words.heading }}</h3>
      <button class="text-button" type="button" data-research-open @click="pool.show()">
        {{ t.studioAssistants.pool.entry }}
      </button>
      <button
        class="icon-button"
        type="button"
        :title="words.close"
        :aria-label="words.close"
        @click="store.visible = false"
      >
        <AppIcon name="close" />
      </button>
    </header>
    <div class="content">
      <div v-if="store.current" class="selected">
        <div class="line">
          <strong>{{ words.version(store.current.number) }}</strong>
          <button class="text-button" type="button" :disabled="store.pending" @click="store.select()">
            {{ words.fresh }}
          </button>
        </div>
        <p>{{ store.current.version.idea }}</p>
      </div>
      <form @submit.prevent="store.submit()">
        <label for="idea-text">{{ store.current ? words.feedback : words.idea }}</label>
        <textarea
          id="idea-text"
          ref="input"
          v-model="store.draft"
          :disabled="store.pending"
          :placeholder="store.current ? undefined : words.placeholder"
          maxlength="4000"
          rows="4"
          data-idea-input
        />
        <label v-if="!store.current" class="check">
          <input v-model="store.includeResearch" type="checkbox" :disabled="store.pending" data-idea-research />
          {{ words.research }}
        </label>
        <small v-if="!store.current && store.includeResearch">{{ words.sources }}</small>
        <StudioIdeaDesignSystem />
        <p v-if="store.pending || store.error" role="status" data-idea-status>
          {{ store.error ? words.error[store.error] : store.job ? words.running : words.waiting }}
        </p>
        <button v-if="store.pending" type="button" class="button" data-idea-cancel @click="store.cancel()">
          {{ words.cancel }}
        </button>
        <button v-else type="submit" class="button primary" :disabled="!canSubmit" data-idea-submit>
          {{ action }}
        </button>
      </form>
      <StudioIdeaResults @add="add" />
    </div>
  </section>
</template>

<style scoped src="./studio-ideas.css"></style>
