<script setup lang="ts">
/**
 * Die Kachel einer Shell im Raster (terminal/42, Plan `.scratch/terminal/specs/shell.md`,
 * Entscheidungen 2, 8 und 12): sichtbar ein Terminal, keine Session, mit dem
 * Zustand als Wort und ohne Ort. Darunter die Stelle, an die EnvironmentView das
 * Terminal der Shell hängt, solange sie in keinem Feld steht.
 */
import { computed, onUnmounted, useTemplateRef, watch } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import type { ShellEntry } from '../../stores/shells'
import { useShellsStore } from '../../stores/shells'
import { shellStateWord } from '../../terminal/shell-facts'
import AppIcon from '../frame/AppIcon.vue'

const props = defineProps<{ shell: ShellEntry }>()
const emit = defineEmits<{
  /** Die Stelle auf der Kachel für das Terminal der Shell, oder `undefined`: keine mehr. */
  slot: [shellId: string, element: HTMLElement | undefined]
}>()

const shells = useShellsStore()
const t = useMessages()
const title = computed(() => shells.titleOf(props.shell.id))
/** Der Startordner relativ zur Umgebung, klein unter dem Titel (terminal/47). */
const folder = computed(() => shells.folderOf(props.shell.id))
const stateWord = computed(() => shellStateWord(props.shell, t.value.environment.shell))
const inLayout = computed(() => shells.inArrangement.has(props.shell.id))

const slot = useTemplateRef('slot')
watch(slot, (element) => emit('slot', props.shell.id, element ?? undefined), { flush: 'post' })
onUnmounted(() => emit('slot', props.shell.id, undefined))

function open(): void {
  shells.show(props.shell.id)
}
</script>

<template>
  <article class="tile shell openable has-live" :class="shell.state" @click="open">
    <h2 class="title" :title="title">
      <AppIcon name="terminal" />
      <button type="button" class="open-session" :aria-label="t.environment.shell.openNamed(title)" @click.stop="open">
        <span>{{ title }}</span>
      </button>
    </h2>
    <p class="facts">
      <span class="state-word">{{ stateWord }}</span>
      <span v-if="shell.shell" class="kind">{{ shell.shell }}</span>
    </p>
    <p v-if="folder" class="folder" :title="shell.folder">{{ folder }}</p>
    <div ref="slot" class="live"></div>
    <footer class="tile-meta">
      <p class="in-layout" :hidden="!inLayout">{{ t.environment.view.inLayout }}</p>
    </footer>
  </article>
</template>

<style scoped>
/* Wie eine Session-Kachel (SessionTile.vue), aber neutral gerahmt: Eine Shell hat keinen Status. */
.shell {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  padding: 14px;
  overflow: hidden;
  cursor: pointer;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-l);
}

.shell:hover {
  border-color: var(--line-hover);
}

.shell:has(.open-session:focus-visible) {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
}

.title {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 6px;
  min-width: 0;
  margin: 0;
  font-size: var(--text-l);
  font-weight: 670;
}

.title :deep(svg) {
  flex: none;
  width: 15px;
  height: 15px;
  color: var(--muted);
}

.open-session {
  display: block;
  min-width: 0;
  padding: 0;
  overflow: hidden;
  color: inherit;
  text-align: left;
  text-overflow: ellipsis;
  white-space: nowrap;
  background: transparent;
  border: 0;
  outline: 0;
  cursor: pointer;
}

.facts {
  display: flex;
  flex-shrink: 0;
  gap: 8px;
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
}

.state-word {
  color: var(--text);
  font-weight: 600;
}

.ended .state-word {
  color: var(--red);
}

.folder {
  flex-shrink: 0;
  margin: 0;
  overflow: hidden;
  color: var(--muted);
  font-family: var(--mono);
  font-size: var(--text-s);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.kind::before {
  margin-inline-end: 8px;
  content: '·';
}

/* Wie auf der Kachel einer Session: Die Fläche bleibt dunkel wie das Terminal. */
.live {
  position: relative;
  flex: 1;
  min-height: 82px;
  overflow: hidden;
  background: var(--base);
  border-radius: var(--radius-m);
}

.tile-meta {
  display: flex;
  flex-shrink: 0;
  height: 20px;
  align-items: center;
}

.in-layout {
  margin: 0;
  color: var(--muted);
  font-size: var(--text-s);
  white-space: nowrap;
}
</style>
