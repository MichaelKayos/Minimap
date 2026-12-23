<script setup lang="ts">
import { computed, ref } from 'vue'
import type { InterviewActor } from '../../../../shared/contract/interviews'
import { actors } from '../../studio-assistants/interview'
import InterviewAvatar from './InterviewAvatar.vue'
import InterviewMenu from './InterviewMenu.vue'
import ModalDialog from '../ui/ModalDialog.vue'
import AppIcon from '../ui/AppIcon.vue'
import '../studio/studio-dialog.css'
import { useMessages } from '../../composables/use-i18n'
import { useInterviewsStore } from '../../stores/studio-assistants/interviews'
const store = useInterviewsStore()
const messages = useMessages()
const w = computed(() => messages.value.studioAssistants.interview)
const actor = computed(() => store.actor)
const settings = ref(false)
function choose(a: InterviewActor) {
  store.actor = a
  settings.value = false
}
function changeDefault(a: InterviewActor) {
  store.state.defaultActor = a
  store.actor = a
  void store.persist()
}
</script>
<template>
  <div>
    <h1 class="question">{{ w.heading }}</h1>
    <div class="actor-choice" data-interview-actor>
      <InterviewMenu :label="w.actor">
        <template #trigger
          ><InterviewAvatar :actor="actor" /><strong>{{ w.actorName[actor] }}</strong><AppIcon name="down"
        /></template>
        <div v-for="a in actors" :key="a" role="none" class="actor-row">
          <button role="menuitemradio" :aria-checked="actor === a" :data-actor="a" type="button" @click="choose(a)">
            <InterviewAvatar :actor="a" /><span class="identity"
              ><strong>{{ w.actorName[a] }}</strong><small>{{ w.role[a] }}</small></span
            ><AppIcon v-if="actor === a" name="check" />
          </button>
          <button
            type="button"
            role="menuitemcheckbox"
            class="favorite"
            :aria-checked="store.state.defaultActor === a"
            :aria-label="w.defaultActor + ' · ' + w.actorName[a]"
            :title="w.defaultActor + ' · ' + w.actorName[a]"
            @click="changeDefault(a)"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              stroke="currentColor"
              stroke-width="1.7"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="m12 2 3 6.5 7 .9-5.1 5 1.3 7-6.2-3.5-6.2 3.5 1.3-7-5.1-5 7-.9Z" />
            </svg>
          </button>
        </div>
        <button role="menuitem" type="button" @click="settings = true">
          <AppIcon name="settings" />{{ w.initiative }}
        </button>
      </InterviewMenu>
      <small>{{ w.role[actor] }}</small>
    </div>
  </div>
  <ModalDialog
    v-if="settings"
    class="modal-dialog studio-dialog"
    return-focus
    :aria-label="w.actor"
    @close="settings = false"
  >
    <header class="dialog-heading">
      <h1>{{ w.actor }}</h1>
      <button class="button quiet" type="button" :aria-label="w.cancel" @click="settings = false">
        <AppIcon name="close" />
      </button>
    </header>
    <div class="fields">
      <div v-for="a in actors" :key="a" class="profile">
        <button type="button" class="button quiet" :data-actor="a" :aria-pressed="actor === a" @click="choose(a)">
          <AppIcon v-if="actor === a" name="check" />{{ w.actorName[a] }} · {{ w.role[a] }}
        </button>
        <button type="button" class="button" :aria-pressed="store.state.defaultActor === a" @click="changeDefault(a)">
          <AppIcon v-if="store.state.defaultActor === a" name="check" />{{ w.defaultActor }}
        </button>
        <label
          >{{ w.initiative
          }}<select v-model="store.state.initiative[a]" @change="store.persist()">
            <option v-for="(name, level) in w.level" :key="level" :value="level">{{ name }}</option>
          </select></label
        >
      </div>
    </div>
  </ModalDialog>
</template>
<style scoped>
.question {
  font-size: var(--text-display);
  font-weight: 680;
  letter-spacing: -0.025em;
  line-height: 1.24;
  margin: 0 0 14px;
}
.actor-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 36px;
  align-items: center;
  width: min(288px, 87vw);
  border-radius: var(--radius-s);
}
.actor-row:hover {
  background: var(--hover);
}
.actor-row .favorite {
  width: 32px;
  height: 32px;
  padding: 0;
  display: grid;
  place-items: center;
  fill: none;
  color: var(--muted);
}
.actor-row .favorite[aria-checked='true'] {
  fill: currentColor;
  color: var(--accent);
}
.actor-row .favorite:hover {
  background: var(--selected);
}
.actor-row .ui-icon {
  color: var(--accent);
}

.actor-choice {
  display: flex;
  align-items: center;
  gap: 6px;
  border: 0;
  padding: 0;
  font-size: var(--text-m);
  background: none;
  color: var(--text);
  margin-bottom: -8px;
}
.identity {
  display: grid;
  flex: 1;
  gap: 2px;
}
.actor-choice:hover {
  color: var(--accent);
}
.profile {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  justify-content: space-between;
}
.profile label {
  width: 100%;
  color: var(--muted);
  font-size: var(--text-s);
}
small {
  font-size: var(--text-s);
  color: var(--muted);
}
</style>
