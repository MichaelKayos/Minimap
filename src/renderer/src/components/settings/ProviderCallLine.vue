<script setup lang="ts">
/**
 * Eine Zeile des Aufrufs (cli-aufrufe/10): Wort für Wort, Platzhalter und gekürzte Werte leiser; lange Aufrufe
 * brechen zwischen den Wörtern um und rollen nie seitlich.
 */
defineProps<{
  words: { kind: string; prefix: string; parts: { text: string; kind: string }[]; long: boolean }[]
  label: string
}>()
</script>

<template>
  <code class="call-line" :aria-label="label"
    ><template v-for="(word, at) in words" :key="at"
      >{{ at ? ' ' : ''
      }}<span class="call-word" :data-word="word.kind" :data-long="word.long ? '' : undefined"
        >{{ word.prefix
        }}<span v-for="(part, partAt) in word.parts" :key="partAt" :data-kind="part.kind">{{ part.text }}</span></span
      ></template
    ></code
  >
</template>

<style scoped>
.call-line {
  display: block;
  margin: 10px 0 4px;
  padding: 10px 12px;
  background: var(--inset);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  font: var(--text-s) / 1.6 var(--mono);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  user-select: text;
}

/* Kurze Wörter brechen nie am Bindestrich; lange (JSON in `--settings`) brechen, wo sie müssen. */
.call-word:not([data-long]) {
  white-space: nowrap;
}

.call-word[data-word='program'] {
  font-weight: 600;
}

.call-word[data-word='variable'] {
  color: var(--muted);
}

.call-line [data-kind='placeholder'],
.call-line [data-kind='secret'] {
  color: var(--muted);
}
</style>
