<script setup lang="ts">
// Entwurf „Stapel“ (workflows/90): was dieser Rechner beansprucht hat, in der Reihenfolge der Arbeit, darunter die
// Ansprüche anderer Rechner.
import { computed, ref, shallowRef } from 'vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import ModalDialog from '@src/renderer/src/components/ui/ModalDialog.vue'
import SwitchButton from '@src/renderer/src/components/ui/SwitchButton.vue'
import type { Eintrag, Fremd } from './stapel'

const props = defineProps<{ items: Eintrag[]; others: Fremd[] }>()
const emit = defineEmits<{ fastlane: [number: number, on: boolean]; release: [number: number] }>()
const words = { running: 'läuft', 'needs-you': 'braucht dich', halted: 'angehalten', waiting: 'wartet' }
const tone = ({ stand }: Eintrag) => (stand === 'running' || stand === 'needs-you' ? 'status-' + stand : '')
const machine = ref('DESKTOP-B')
const naming = ref<string>()
const releasing = shallowRef<{ number: number; title: string; machine?: string }>()
const empty = computed(() => !props.items.length)
function rename() {
  if (!naming.value?.trim()) return
  machine.value = naming.value.trim()
  naming.value = undefined
}
function release() {
  if (releasing.value) emit('release', releasing.value.number)
  releasing.value = undefined
}
</script>
<template>
  <section class="stack" aria-labelledby="stack-title">
    <div class="head">
      <h2 id="stack-title">Stapel</h2>
      <button type="button" class="button quiet" :aria-label="`Rechner umbenennen, jetzt „${machine}“`" @click="naming = machine">
        <AppIcon name="rename" />{{ machine }}
      </button>
    </div>
    <p v-if="empty" class="empty">Leer</p>
    <ol v-else class="rows">
      <li v-for="item in items" :key="item.number" class="row">
        <div class="text">
          <strong class="title">PR {{ item.number }} · {{ item.title }}</strong>
          <span class="state" :class="tone(item)">
            <span v-if="tone(item)" class="status-dot" aria-hidden="true"></span>
            <span class="status-word">{{ words[item.stand] }}</span>
            <span v-if="item.autopilot">{{ item.autopilot }}</span>
            <span v-if="item.detail">{{ item.detail }}</span>
          </span>
        </div>
        <SwitchButton
          :on="!!item.fastlane"
          label="Fastlane"
          :name="`PR ${item.number}`"
          @toggle="$emit('fastlane', item.number, $event)"
        />
        <button type="button" class="button quiet" :aria-label="`PR ${item.number} freigeben`" @click="releasing = item">
          Freigeben
        </button>
      </li>
    </ol>
    <template v-if="others.length">
      <h2>Auf anderen Rechnern</h2>
      <ul class="rows">
        <li v-for="item in others" :key="item.number" class="row">
          <div class="text">
            <strong class="title">PR {{ item.number }} · {{ item.title }}</strong>
            <span class="state"
              ><span class="status-word">{{ item.machine }}</span><span>{{ item.since }}</span></span
            >
          </div>
          <button type="button" class="button quiet" :aria-label="`PR ${item.number} freigeben`" @click="releasing = item">
            Freigeben
          </button>
        </li>
      </ul>
    </template>
    <ModalDialog v-if="naming !== undefined" class="modal-dialog form-dialog" aria-labelledby="name-title" @close="naming = undefined">
      <header class="dialog-heading"><h1 id="name-title">Name dieses Rechners</h1></header>
      <form @submit.prevent="rename">
        <div class="fields">
          <label class="field"
            ><span class="caption">Name</span><input v-model="naming" type="text" maxlength="63" autofocus
          /></label>
        </div>
        <footer class="dialog-actions">
          <button type="button" class="button" @click="naming = undefined">Abbrechen</button>
          <button type="submit" class="button primary" :disabled="!naming?.trim()">Speichern</button>
        </footer>
      </form>
    </ModalDialog>
    <ModalDialog v-if="releasing" class="modal-dialog form-dialog" aria-labelledby="release-title" @close="releasing = undefined">
      <header class="dialog-heading">
        <h1 id="release-title">PR {{ releasing.number }} freigeben?</h1>
      </header>
      <p class="release">
        {{
          releasing.machine
            ? `„${releasing.machine}“ arbeitet vielleicht noch daran. Danach kann ihn jeder Rechner nehmen.`
            : 'Danach kann ihn jeder Rechner nehmen.'
        }}
      </p>
      <footer class="dialog-actions">
        <button type="button" class="button" autofocus @click="releasing = undefined">Abbrechen</button>
        <button type="button" class="button primary" @click="release">Freigeben</button>
      </footer>
    </ModalDialog>
  </section>
</template>
<style scoped>
.stack {
  margin-bottom: 24px;
}
.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
}
h2 {
  margin: 0 0 10px;
  font-size: var(--text-l);
}
.head h2 {
  margin: 0;
}
.empty {
  margin: 0;
  color: var(--muted);
}
.rows {
  margin: 0 0 24px;
  padding: 0;
  list-style: none;
  border: 1px solid var(--line);
  border-radius: var(--radius-l);
  background: var(--surface);
}
.row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 4px 8px;
  padding: 10px 12px 10px 14px;
  border-bottom: 1px solid var(--line);
}
.row:last-child {
  border-bottom: 0;
}
.text {
  flex: 1 1 240px;
  min-width: 0;
  display: grid;
  gap: 2px;
}
.title {
  overflow-wrap: anywhere;
}
.state {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  color: var(--muted);
  font-size: var(--text-m);
}
.release {
  margin: 0;
  padding: 0 20px 16px;
}
</style>
