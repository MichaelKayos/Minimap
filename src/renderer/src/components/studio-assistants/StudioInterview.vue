<script setup lang="ts">
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useInterviewsStore } from '../../stores/studio-assistants/interviews'
import { toggleChoice } from '../../studio-assistants/interview'
import type { InterviewKey } from '../../../../shared/contract/interviews'
import InterviewActorPicker from './InterviewActorPicker.vue'
import InterviewStatus from './InterviewStatus.vue'
import InterviewTranscript from './InterviewTranscript.vue'
import AppIcon from '../ui/AppIcon.vue'
import InterviewDraft from './InterviewDraft.vue'
const store = useInterviewsStore()
const talk = computed(() => store.current)
const messages = useMessages()
const w = computed(() => messages.value.studioAssistants.interview)
const editor = useTemplateRef('input')
const history = useTemplateRef('history')
const latest = ref<InterviewKey>()
const label = computed(() => (talk.value ? w.value.answer : w.value.start))
const text = computed({
  get: () => talk.value?.unsent ?? store.first,
  set: (value: string) => {
    if (!talk.value) store.first = value
    else {
      talk.value.unsent = value
      void store.persist()
    }
  }
})
const ready = computed(() => !!text.value.trim() && !talk.value?.pending && !store.busy)
const status = computed(() => (store.error ? w.value[store.error] : w.value.loading))
const recent = computed(() =>
  store.state.interviews.map((item) => ({
    id: item.id,
    actor: item.actor,
    title: item.values.title || item.values.idea
  }))
)
const resume = computed(() => !talk.value && store.state.interviews.length > 0)
function submit() {
  latest.value = talk.value?.deep ? undefined : (talk.value?.key ?? 'idea')
  void store.send()
}
function key(event: KeyboardEvent) {
  if (event.shiftKey || event.isComposing) return
  event.preventDefault()
  submit()
}
function choice(item: string) {
  text.value = toggleChoice(text.value, item)
  editor.value?.focus()
}
async function focus() {
  await nextTick()
  editor.value?.focus()
  if (history.value) history.value.scrollTop = history.value.scrollHeight
}
watch(
  [
    () => store.loaded,
    () => talk.value?.id,
    () => talk.value?.turns.length,
    () => talk.value?.question,
    () => store.busy
  ],
  focus,
  { flush: 'post' }
)
onMounted(async () => {
  await store.load()
  await focus()
})
</script>
<template>
  <div class="studio-interview">
    <header class="actions">
      <button type="button" class="button quiet" @click="store.visible = false">{{ w.back }}</button>
      <button v-if="talk" class="button quiet" type="button" @click="store.select()">
        <AppIcon name="plus" />{{ w.newIdea }}
      </button>
    </header>
    <div v-if="!store.loaded" class="status">
      {{ status }}
      <button v-if="store.error" type="button" class="button" @click="store.load()">{{ w.retry }}</button>
    </div>
    <div v-else class="conversation" :class="{ started: !!talk }">
      <section class="chat" :class="{ welcome: !talk }">
        <div v-if="talk" ref="history" class="history" role="log">
          <InterviewTranscript :talk="talk" @choice="choice" />
        </div>
        <InterviewActorPicker v-else />
        <InterviewStatus />
        <form class="composer" @submit.prevent="submit">
          <textarea
            ref="input"
            v-model="text"
            data-interview-input
            rows="3"
            :aria-label="label"
            :placeholder="label"
            @keydown.enter="key"
          />
          <div>
            <button type="submit" class="button" :disabled="!ready" data-interview-send>
              {{ w.send }}
            </button>
          </div>
        </form>
        <section v-if="resume" class="resume">
          <h2>{{ w.resume }}</h2>
          <button
            v-for="item in recent"
            :key="item.id"
            data-interview-resume
            type="button"
            @click="store.select(item.id)"
          >
            <span>{{ item.title }}</span><small>{{ w.actorName[item.actor] }}</small>
          </button>
        </section>
      </section>
      <InterviewDraft v-if="talk" :key="talk.id" :talk="talk" :latest="latest" />
    </div>
  </div>
</template>
<style scoped src="./studio-interview.css"></style>
