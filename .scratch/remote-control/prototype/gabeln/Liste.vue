<script setup lang="ts">
/** Kein Chat offen: die Sessions. Ein Gespräch mit Zweigen ist eine Zeile; sie nennt, welcher Zweig dich braucht. */
import { computed } from 'vue'
import { Network } from '@lucide/vue'
import ViewHeader from '@src/renderer/src/phone/components/frame/ScreenHeader.vue'
import AppIcon from '@src/renderer/src/components/ui/AppIcon.vue'
import { sessionStatusWord, statusClass } from '@src/renderer/src/sessions/status'
import type { Gespraeche } from './baum'
import Eingabe from './Eingabe.vue'

const props = defineProps<{ bestand: Gespraeche }>()
const emit = defineEmits<{ open: [id: string]; map: [id: string] }>()
const folge = ['needs-you', 'running', 'free'] as const
const zeilen = computed(() =>
  props.bestand.alle
    .filter(({ aus }) => !aus.length)
    .map((wurzel) => {
      const baum = props.bestand.baum(wurzel.id)
      const vorn = folge.flatMap((status) => baum.filter((item) => item.status === status))[0] ?? wurzel
      const pr = baum.find((item) => item.pr)?.pr
      return { wurzel, vorn, zweige: baum.length - 1, pr }
    })
)
const gruppen = computed(() =>
  folge
    .map((status) => ({ status, zeilen: zeilen.value.filter(({ vorn }) => vorn.status === status) }))
    .filter((gruppe) => gruppe.zeilen.length)
)
</script>

<template>
  <article>
    <ViewHeader title="Chats" root>
      <span>minimap</span>
      <template #pick
        ><select aria-label="Projekt">
          <option>minimap</option>
          <option>Alle Projekte</option>
        </select></template
      >
    </ViewHeader>
    <div class="scroll">
      <p v-if="!gruppen.length" class="empty">Was soll entstehen?</p>
      <section v-for="gruppe in gruppen" :key="gruppe.status" :class="statusClass(gruppe.status)">
        <h2 class="status-label">
          <span class="status-dot" /><span class="status-word gross"
            >{{ sessionStatusWord(gruppe.status) }} · {{ gruppe.zeilen.length }}</span
          >
        </h2>
        <ul class="rows">
          <li v-for="{ wurzel, vorn, zweige, pr } in gruppe.zeilen" :key="wurzel.id">
            <button type="button" class="row-button" @click="$emit('open', vorn.id)">
              <span class="row-title">{{ wurzel.titel }}</span>
              <span v-if="vorn.frage" class="wartet">{{ vorn.frage.text }}</span>
              <span class="row-meta">
                <span v-if="vorn !== wurzel" class="word zweig"
                  ><AppIcon name="chat" /><span class="truncate">{{ vorn.titel }}</span></span
                >
                <span v-if="pr">#{{ pr.nummer }}</span>
                <span class="age">{{ vorn.alter }}</span>
              </span>
            </button>
            <button
              v-if="zweige"
              type="button"
              class="button quiet baum"
              :aria-label="`Mindmap, ${zweige} Zweige`"
              @click="$emit('map', vorn.id)"
            >
              <Network :size="18" aria-hidden="true" />{{ zweige }}
            </button>
          </li>
        </ul>
      </section>
    </div>
    <Eingabe hinweis="Neue Idee" ohne @senden="emit('open', bestand.beginne($event))" />
  </article>
</template>

<style scoped>
h2 {
  display: flex;
}

.gross::first-letter {
  text-transform: uppercase;
}

li {
  display: flex;
  gap: 12px;
  align-items: center;
}

.row-button {
  flex: 1;
  min-width: 0;
}

.wartet {
  display: block;
  margin-top: 2px;
  font-size: var(--text-m);
}

.row-meta {
  flex-wrap: nowrap;
}

.zweig {
  flex: 0 1 auto;
}

.zweig :deep(.ui-icon) {
  width: 14px;
  height: 14px;
}

.age {
  flex: none;
}

.baum {
  display: inline-flex;
  flex: none;
  gap: 6px;
  align-items: center;
  margin-right: -8px;
  padding: 0 10px;
}
</style>
