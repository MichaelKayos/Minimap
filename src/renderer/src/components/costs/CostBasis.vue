<script setup lang="ts">
/**
 * Worauf eine Summe beruht, sichtbar unter ihr und nicht im Tooltip (kosten/06): Preise mit
 * Stand und Abo-Hinweis, gemeldete Beträge, Abzweigungen, Tokens ohne Preis mit „Preis
 * eintragen“ und laufende Sessions. Welche Zeilen erscheinen, entscheidet `basisLines`.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { basisLines, type BasisFlags } from '../../costs/basis'
import './cost-page.css'

const props = defineProps<{ flags: BasisFlags }>()
const emit = defineEmits<{ enterPrice: [model: string] }>()
const t = useMessages()
const lines = computed(() => basisLines(props.flags))
</script>

<template>
  <p v-for="line in lines" :key="line.key" class="cost-basis">
    {{ line.text }}
    <button v-if="line.enterPrice" type="button" class="enter-price" @click="emit('enterPrice', line.enterPrice)">
      {{ t.costs.actions.enterPrice }}
    </button>
  </p>
</template>

<style scoped>
.cost-basis {
  max-width: 80ch;
  margin: 6px 0 0;
  color: var(--muted);
  font-size: var(--text-s);
}

.cost-basis + .cost-basis {
  margin-top: 2px;
}
</style>
