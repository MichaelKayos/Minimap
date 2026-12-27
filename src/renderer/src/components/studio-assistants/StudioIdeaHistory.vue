<script setup lang="ts">
import { computed } from 'vue'
import { useStudioIdeasStore } from '../../stores/studio-assistants/studio-ideas'
import { useMessages } from '../../composables/use-i18n'

const store = useStudioIdeasStore()
const t = useMessages()
const words = computed(() => t.value.studioAssistants.ideas)
</script>
<template>
  <section v-if="store.rows.length || store.historyError" class="history">
    <h4>{{ words.history }}</h4>
    <button v-if="store.historyError" type="button" class="text-button" @click="store.show()">
      {{ words.historyFailed }} · {{ words.retry }}
    </button>
    <button
      v-for="row in store.rows"
      :key="row.version.id"
      type="button"
      class="version"
      data-idea-version
      :aria-current="row === store.current"
      :disabled="store.pending"
      :title="row.version.feedback ?? row.version.idea"
      @click="store.open(row)"
    >
      <strong>{{ row.from ? words.change(row.from, row.number) : words.version(row.number) }}</strong>
      <span>{{ row.version.feedback ?? row.version.idea }}</span>
    </button>
  </section>
</template>
<style scoped src="./studio-ideas.css"></style>
