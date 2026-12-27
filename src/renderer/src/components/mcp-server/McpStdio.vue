<script setup lang="ts">
/**
 * Abschnitt *Ohne laufende App (stdio)*, zuletzt in der Gruppe „MCP-Server“ (mcp-server/09, Q19, Q28): ab Werk
 * zugeklappt; „Anzeigen“ zeigt die Teile der Erweiterungen, die laufen (`stdioSettings`; die Inbox ihre
 * MCP-Konfiguration zum Kopieren und Prüfen). Ohne Teil setzt die Gruppe den Abschnitt nicht ein.
 */
import { ref, useId } from 'vue'
import { useMessages } from '../../composables/use-i18n'

defineProps<{ parts: readonly object[] }>()

const t = useMessages()
const headingId = useId()
const open = ref(false)
</script>

<template>
  <section class="stdio" :aria-labelledby="`${headingId}-heading`" data-section="stdio">
    <div class="section-head">
      <h3 :id="`${headingId}-heading`">{{ t.mcpServer.sections.stdio }}</h3>
      <button
        type="button"
        class="button quiet"
        :aria-expanded="open"
        :aria-controls="`${headingId}-body`"
        @click="open = !open"
      >
        {{ open ? t.mcpServer.stdio.hide : t.mcpServer.stdio.show }}
      </button>
    </div>
    <div v-if="open" :id="`${headingId}-body`">
      <component :is="part" v-for="(part, index) in parts" :key="index" />
    </div>
  </section>
</template>

<style scoped>
.stdio {
  margin-top: 8px;
}

/* Überschrift links, „Anzeigen“ rechts, wie im Clickdummy abgenommen. */
.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 34px;
  margin: 20px 0 4px;
}

.section-head h3 {
  margin: 0;
}
</style>
