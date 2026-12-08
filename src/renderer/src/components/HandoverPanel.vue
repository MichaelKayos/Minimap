<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Session } from '../../../shared/session'
import { useMessages } from '../i18n'
import { canTakeOver } from '../preview/reading'

/**
 * Eine Zeile über dem Verlauf einer Session, die woanders läuft: wo, dass man
 * hier nur mitliest, und bei einem Terminal `/bg` zum Kopieren. Die Erklärung
 * steht eingeklappt dahinter: Wer täglich hineinschaut, liest sie nicht jedes Mal.
 * Neutral gehalten: Amber gehört dem Status *braucht dich*.
 */
const props = defineProps<{ session: Session }>()

const t = useMessages()
const copyStatus = ref<'copied' | 'failed'>()

const place = computed(() => {
  const words = t.value.files.reading.place
  const { hostApp } = props.session
  return hostApp ? words[hostApp] : words.terminal
})
const takeOver = computed(() => canTakeOver(props.session))

async function copy(): Promise<void> {
  try {
    await navigator.clipboard.writeText('/bg')
    copyStatus.value = 'copied'
  } catch {
    copyStatus.value = 'failed'
  }
}

/** Der Knopf „Übernehmen“ in der Kopfzeile kopiert denselben Befehl. */
defineExpose({ copy })
</script>

<template>
  <section class="handover" :aria-label="place">
    <p class="line">
      <strong class="place">{{ place }}</strong>
      <span class="read-only">{{ t.files.reading.readOnly }}</span>
      <button v-if="takeOver" type="button" class="button copy" @click="copy">
        <code>/bg</code> {{ t.files.reading.copy }}
      </button>
      <span v-if="copyStatus" class="copy-status" :class="{ failed: copyStatus === 'failed' }" role="status">
        {{ copyStatus === 'copied' ? t.files.reading.copied : t.files.reading.copyFailed }}
      </span>
    </p>
    <details class="more">
      <summary>{{ takeOver ? t.files.reading.howTakeOver : t.files.reading.whyNoTakeOver }}</summary>
      <p v-if="takeOver">
        {{ t.files.reading.takeOverBefore }} <code>/bg</code> {{ t.files.reading.takeOverAfter }}
      </p>
      <p v-else>{{ t.files.reading.hostAppOnly }}</p>
    </details>
  </section>
</template>

<style scoped>
.handover {
  display: flex;
  flex-shrink: 0;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 16px;
  padding: 7px var(--reading-inline);
  border-bottom: 1px solid var(--line);
  background: var(--inset);
  font-size: var(--text-s);
}

.line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
  min-width: 0;
  margin: 0;
  color: var(--muted);
}

.place {
  color: var(--text);
  font-weight: 650;
}

.copy {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 26px;
  padding: 2px 8px;
  font-size: var(--text-s);
}

.copy code {
  color: var(--accent);
}

.copy-status {
  color: var(--green);
}

.copy-status.failed {
  color: var(--red);
}

.more {
  margin-inline-start: auto;
  color: var(--muted);
}

.more summary {
  cursor: pointer;
  border-radius: var(--radius-s);
}

.more summary:hover {
  color: var(--text);
}

.more[open] {
  flex-basis: 100%;
  margin-inline-start: 0;
}

.more p {
  max-width: 90ch;
  margin: 4px 0 2px;
}
</style>
