<script setup lang="ts">
/**
 * Ideenschritt mit Auswahl „Designsystem“ (D19): Standard vorbelegt, „Keins“ möglich. Ist `DESIGN.md` größer als
 * 24 KB, steht „Designsystem zu groß“ und es wird nichts erzeugt (D12). Sonst entsteht eine verknüpfte Fassung.
 */
import { computed, ref } from 'vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import { useModel } from './model'

const { model, t } = useModel()
const app = useMessages()
const s = model.state
const idea = ref(t.idea.sample)
const choice = ref<string>(s.defaultId ?? '')
const limit = 24
const size = computed(() => model.system(choice.value)?.sizeKb ?? 0)
const tooLarge = computed(() => size.value > limit)
const canCreate = computed(() => !!idea.value.trim() && !tooLarge.value)

function create(): void {
  if (!canCreate.value) return
  model.addIdea(idea.value.split(/[.!?]/)[0]?.slice(0, 40) ?? idea.value, choice.value || null)
}
</script>

<template>
  <div class="idea-step">
    <button type="button" class="button quiet back" @click="s.ideaOpen = false">
      <AppIcon name="back" />{{ app.studioAssistants.ideas.close }}
    </button>
    <h3 class="side-section">{{ app.studioAssistants.ideas.heading }}</h3>
    <form class="fields" @submit.prevent="create">
      <label class="field">
        <span>{{ app.studioAssistants.ideas.idea }}</span>
        <textarea v-model="idea" rows="5" :placeholder="app.studioAssistants.ideas.placeholder"></textarea>
      </label>
      <label class="field">
        <span>{{ t.idea.designSystem }}</span>
        <select v-model="choice">
          <option v-for="system in model.sortedSystems()" :key="system.id" :value="system.id">
            {{ system.name }}{{ s.defaultId === system.id ? t.idea.defaultSuffix : '' }}
          </option>
          <option value="">{{ t.idea.none }}</option>
        </select>
      </label>
      <p v-if="tooLarge" class="problem" role="status">{{ t.idea.tooLarge(size, limit) }}</p>
      <button type="submit" class="button primary" :disabled="!canCreate">{{ app.studioAssistants.ideas.create }}</button>
    </form>
  </div>
</template>

<style scoped>
.idea-step {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  overflow: auto;
}

.back {
  align-self: flex-start;
  margin: 4px 8px;
}

.fields {
  display: grid;
  gap: 12px;
  padding: 4px 16px 16px;
}

.field {
  display: grid;
  gap: 4px;
  color: var(--muted);
  font-size: var(--text-s);
}

.field :is(textarea, select) {
  width: 100%;
  box-sizing: border-box;
}

.problem {
  margin: 0;
  color: var(--red);
  font-weight: 600;
}
</style>
