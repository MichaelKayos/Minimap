<script setup lang="ts">
/**
 * Leiste über der Seite (wie CompareBar). Am Designsystem: Name, „Standard“, „n nicht übernommen“ (öffnet
 * „Prototypen“), „Tokens ungültig“ mit Grund, „Im Worktree geändert“ mit Worktree, „DESIGN.md öffnen“ (D5, D13, D20,
 * D22). Am Prototyp: das verknüpfte Designsystem mit „Wählen …“ (D11) und je Zustand Wort und Aktionen (D17, D23):
 * Übernehmen geht über die Vorschau (F4), Ignorieren lässt sich rückgängig machen (F25), ohne Session „Neue Session …“.
 */
import { computed } from 'vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import { useMessages } from '@src/renderer/src/composables/use-i18n'
import { useModel } from './model'

const emit = defineEmits<{ showPrototypes: [] }>()
const { model, t } = useModel()
const app = useMessages()
const s = model.state
const system = computed(() => model.system(s.active))
const prototype = computed(() => model.prototype(s.active))
const linked = computed(() => model.system(prototype.value?.designSystem))
const outdated = computed(() => (system.value ? model.outdated(system.value.id).length : 0))
const file = computed(() => (system.value ? (system.value.linkedFile ?? `${system.value.folder}/DESIGN.md`) : ''))
</script>

<template>
  <div class="ds-bar">
    <template v-if="system">
      <AppIcon name="layers" />
      <strong class="name" :title="system.name">{{ system.name }}</strong>
      <span v-if="s.defaultId === system.id" class="word">{{ t.isDefault }}</span>
      <button v-if="outdated" type="button" class="button quiet strong" @click="emit('showPrototypes')">
        {{ t.bar.pending(outdated) }}
      </button>
      <span v-if="system.invalid" class="word problem" :title="system.invalid">{{ t.invalid }} · {{ system.invalid }}</span>
      <span v-if="system.worktree" class="word">{{ t.inWorktree }} · {{ system.worktree }}</span>
      <span class="actions">
        <button type="button" class="button quiet" :title="file" @click="model.write(file, 'im Explorer geöffnet')">
          {{ t.bar.openFile }}
        </button>
        <button v-if="s.defaultId !== system.id" type="button" class="button quiet" @click="model.makeDefault(system.id)">
          {{ t.menu.makeDefault }}
        </button>
      </span>
    </template>
    <template v-else-if="prototype">
      <span class="label">{{ t.bar.label }}</span>
      <strong class="name" :title="linked?.name">{{ linked?.name ?? t.bar.none }}</strong>
      <button type="button" class="button quiet" @click="s.dialog = { kind: 'choose', prototype: prototype.id }">
        {{ t.bar.choose }}
      </button>
      <template v-if="s.ignored === prototype.id">
        <span class="word">{{ t.bar.ignored }}</span>
        <span class="actions">
          <button type="button" class="button quiet" @click="model.undoIgnore()">{{ t.bar.undo }}</button>
        </span>
      </template>
      <template v-else-if="prototype.delivery === 'waiting'">
        <span class="word strong">{{ app.studio.handoff.state.waiting }}</span>
        <span class="actions">
          <button type="button" class="button quiet" @click="model.hold(prototype.id)">{{ app.studio.handoff.hold }}</button>
        </span>
      </template>
      <span v-else-if="prototype.delivery === 'sent'" class="word">{{ app.studio.handoff.state.sent }}</span>
      <template v-else-if="prototype.relation === 'changed' && !s.preview">
        <span class="word strong">{{ t.bar.changed }}</span>
        <span v-if="prototype.delivery === 'held'" class="word">{{ app.studio.handoff.state.held }}</span>
        <span v-if="!prototype.session" class="word">{{ t.rowState.noSession }}</span>
        <span class="actions">
          <button type="button" class="button quiet" @click="model.ignore(prototype.id)">{{ t.bar.ignore }}</button>
          <button v-if="prototype.session" type="button" class="button primary" @click="s.preview = { ids: [prototype.id] }">
            {{ t.bar.apply }}
          </button>
          <button v-else type="button" class="button" @click="model.startSession(prototype)">
            {{ app.studio.menu.newSession }}
          </button>
        </span>
      </template>
      <span v-else-if="prototype.relation === 'tokens-waiting'" class="word">{{ t.rowState.tokensWaiting }}</span>
    </template>
  </div>
</template>

<style scoped>
.ds-bar {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  gap: 4px 10px;
  align-items: center;
  min-height: 40px;
  padding: 4px 12px;
  border-bottom: 1px solid var(--line);
}

.name {
  max-width: 240px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.label {
  color: var(--muted);
}

.word {
  color: var(--muted);
  font-size: var(--text-s);
  white-space: nowrap;
}

.strong {
  color: var(--text);
  font-weight: 600;
}

.word.problem {
  color: var(--red);
  font-weight: 600;
}

/* Das Aktionspaar bricht nur als Ganzes um und steht rechts (F3). */
.actions {
  display: flex;
  flex-wrap: nowrap;
  gap: 8px;
  margin-left: auto;
}
</style>
