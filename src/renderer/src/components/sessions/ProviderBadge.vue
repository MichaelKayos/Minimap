<script setup lang="ts">
/**
 * Erkennbarkeit des Anbieters einer Session (gemini-integration/05):
 * kompakt als einzelnes Icon im Session-Baum, sonst als neutrales Badge mit
 * Wort („Claude“ / „Gemini“) im Raster und in den Session-Details. Bewusst
 * ohne Status-Farben. Hat der Anbieter mehr als ein Konto, steht dessen Name dahinter
 * („Claude · Arbeit“, mehrere-konten/14); gekürzt trägt der Tooltip ihn ganz.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { providerIcon, providerShortName } from '../../sessions/session-identity'

const props = defineProps<{
  providerId: string
  /** Nur das kompakte Icon (Session-Baum), sonst Badge mit Wort (Raster & Details). */
  compact?: boolean
  /** Der Kontoname aus `nameOf` (Store `accounts`), nur am Badge mit Wort. */
  account?: string | undefined
}>()

const t = useMessages()
const label = computed(() => providerShortName(props.providerId, t.value.providerSettings))
/** Ein Konto, das wie der Anbieter heißt (Vorgabe des ersten), steht nicht doppelt da. */
const account = computed(() => (props.account === label.value ? undefined : props.account))
const full = computed(() => (account.value ? `${label.value} · ${account.value}` : label.value))
const icon = computed(() => providerIcon(props.providerId))
</script>

<template>
  <span
    v-if="compact"
    class="provider-icon"
    :class="{ claude: icon.tone === 'claude', gemini: icon.tone === 'gemini' }"
    role="img"
    :aria-label="label"
    :title="label"
    >{{ icon.glyph }}</span
  >
  <span v-else class="provider-badge" :class="{ named: account }" :title="full">
    <span
      class="provider-icon"
      :class="{ claude: icon.tone === 'claude', gemini: icon.tone === 'gemini' }"
      aria-hidden="true"
      >{{ icon.glyph }}</span
    >
    <span class="provider-name truncate">{{ full }}</span>
  </span>
</template>

<style scoped>
.provider-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 1px 6px;
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
  background: var(--inset);
  color: var(--muted);
  font-size: var(--text-s);
  line-height: 1.25;
  white-space: nowrap;
  flex-shrink: 0;
}

/* Ein langer Kontoname kürzt; Zeichen und Anfang des Anbieters bleiben. */
.provider-badge.named {
  flex-shrink: 1;
  min-width: 15ch;
  max-width: 28ch;
}

.provider-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  border: 1px solid var(--line);
  border-radius: var(--radius-s);
  background: var(--surface);
  color: var(--muted);
  font-size: var(--text-s);
  font-weight: 700;
  line-height: 1;
  flex-shrink: 0;
}

.provider-icon.claude {
  color: var(--text);
}

.provider-icon.gemini {
  color: var(--accent);
  background: var(--accent-bg);
  border-color: var(--line-strong);
}
</style>
