<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useResearchPoolStore } from '../../stores/studio-assistants/research-pool'
import type { ResearchInsight } from '../../../../shared/contract/research-pool'
import FeedbackTransfer from './FeedbackTransfer.vue'

const pool = useResearchPoolStore()
const t = useMessages()
const w = computed(() => t.value.studioAssistants.insight)
const active = shallowRef<ResearchInsight>()
const writing = ref(false)
const sourceIds = ref<string[]>([])
const text = ref('')
const failed = ref(false)
const sources = computed(() => pool.notes.filter((n) => active.value?.noteIds.includes(n.id)))
async function save() {
  const insight = await pool.saveInsight(text.value, sourceIds.value)
  if (!insight) {
    failed.value = true
    return
  }
  active.value = insight
  writing.value = false
  text.value = ''
  sourceIds.value = []
  failed.value = false
}
</script>
<template>
  <section class="insights">
    <form v-if="writing" @submit.prevent="save">
      <strong>{{ w.originals }}</strong>
      <label v-for="note in pool.notes" :key="note.id">
        <input
          type="checkbox"
          v-model="sourceIds"
          :value="note.id"
          :disabled="pool.pending"
          :data-insight-source="note.id"
        />
        {{ note.source }} · {{ note.text }}
      </label>
      <label
        >{{ w.text }}<textarea v-model="text" data-insight-text required :disabled="pool.pending" rows="4" />
      </label>
      <p v-if="failed" role="alert">{{ w.failed }}</p>
      <button class="button primary" :disabled="pool.pending || !sourceIds.length || !text.trim()" data-insight-save>
        {{ w.save }}
      </button>
      <button class="button" type="button" :disabled="pool.pending" @click="writing = false">{{ w.cancel }}</button>
    </form>
    <article v-else-if="active" data-insight-detail>
      <button type="button" class="text-button" @click="active = undefined">{{ w.heading }}</button>
      <strong>{{ w.text }}</strong>
      <p>{{ active.text }}</p>
      <FeedbackTransfer :text="active.text" />
      <strong>{{ w.originals }}</strong>
      <p v-for="note in sources" :key="note.id">{{ note.source }} · {{ note.text }}</p>
    </article>
    <template v-else>
      <button type="button" class="button" data-insight-new @click="writing = true">{{ w.new }}</button>
      <button
        v-for="item in pool.insights"
        :key="item.id"
        class="text-button"
        :data-insight="item.id"
        type="button"
        @click="active = item"
      >
        {{ item.text }}
      </button>
    </template>
  </section>
</template>
<style scoped>
.insights,
article,
form {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;
}
p,
label {
  white-space: pre-wrap;
  user-select: text;
  margin: 0;
}
.text-button {
  text-align: left;
  overflow-wrap: anywhere;
  white-space: normal;
  justify-self: start;
}
textarea {
  display: block;
  width: 100%;
}
</style>
