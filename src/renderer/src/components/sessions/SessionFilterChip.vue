<script setup lang="ts">
/**
 * „Filter aktiv: …“ unter der Kopfzeile von Sessions (app-rahmen/72, Clickdummy
 * `filterLine`, `fitChip`): die gesetzten Werte in der Reihenfolge des Menüs, so viele, wie
 * ganz hineinpassen, der Rest als „+n“; der volle Text steht im Namen. Der Chip öffnet das
 * Menü „Filtern“, das Kreuz löscht alle Filter und gibt den Fokus an den Knopf „Filtern“.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { activeFilterWords, fittedCount } from '../../sessions/session-filter-menu'
import { useAccountsStore } from '../../stores/accounts'
import { useSessionFilters } from '../../stores/session-filters'
import AppIcon from '../ui/AppIcon.vue'

const filters = useSessionFilters()
const accounts = useAccountsStore()
const t = useMessages()
const words = computed(() => t.value.sessionFilters)
const values = computed(() => activeFilterWords(filters.selection, t.value, accounts.names))
const text = (shown: number): string => words.value.activeLine(values.value.slice(0, shown))
const full = computed(() => text(values.value.length))

const line = useTemplateRef('line')
const visible = useTemplateRef('visible')
/** Wie viele Werte der Chip zeigt. */
const shown = ref(Number.POSITIVE_INFINITY)
const more = computed(() => Math.max(0, values.value.length - shown.value))

/**
 * Misst, wie viele Werte ganz hineinpassen (von allen abwärts, mindestens einer). Gemessen
 * wird an einer unsichtbaren Kopie des Texts in derselben Breite, nicht am Knoten, den Vue hält.
 */
async function fit(): Promise<void> {
  shown.value = Number.POSITIVE_INFINITY
  await nextTick()
  const span = visible.value
  if (!span?.parentElement) return
  const probe = span.cloneNode(false) as HTMLElement
  probe.setAttribute('aria-hidden', 'true')
  Object.assign(probe.style, { position: 'absolute', visibility: 'hidden', width: `${span.clientWidth}px` })
  span.parentElement.append(probe)
  shown.value = fittedCount(values.value.length, (count) => {
    probe.textContent = text(count)
    return probe.scrollWidth <= probe.clientWidth
  })
  probe.remove()
}

// Die Zeile ändert ihre Breite mit dem Fenster und der Seitenleiste; ohne ResizeObserver misst der Chip nur bei neuen Werten.
let observer: ResizeObserver | undefined
watch(values, () => void fit())
onMounted(() => {
  void fit()
  if (typeof ResizeObserver === 'undefined' || !line.value) return
  observer = new ResizeObserver(() => void fit())
  observer.observe(line.value)
})
onBeforeUnmount(() => observer?.disconnect())

async function clearAll(): Promise<void> {
  filters.clear()
  await nextTick()
  filters.focusButton()
}
</script>

<template>
  <div ref="line" class="filter-line">
    <button
      type="button"
      class="chip-button"
      aria-haspopup="menu"
      :aria-expanded="filters.menuOpen"
      :aria-label="full"
      :title="full"
      @click="filters.menuOpen = true"
    >
      <span ref="visible" class="chip-text">{{ text(shown) }}</span>
      <span v-if="more" class="chip-more">+{{ more }}</span>
    </button>
    <button
      type="button"
      class="icon-button"
      data-action="clear-filters"
      :aria-label="words.clear"
      :title="words.clear"
      @click="clearAll"
    >
      <AppIcon name="close" />
    </button>
  </div>
</template>

<style scoped>
/* Auf der Linie bei 16 px wie Kopfzeile und Baum (Entscheidung 6). */
.filter-line {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 2px;
  min-width: 0;
  margin: -2px 0 6px;
  padding: 0 8px 0 16px;
}

.chip-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* „+n“ bleibt stehen, wenn die Werte gekürzt werden. */
.chip-more {
  flex: none;
  margin-left: 4px;
}

.icon-button {
  width: 22px;
  height: 22px;
}

.icon-button :deep(.ui-icon) {
  width: 14px;
  height: 14px;
}
</style>
