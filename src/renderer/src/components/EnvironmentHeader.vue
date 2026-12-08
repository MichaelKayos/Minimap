<script setup lang="ts">
/**
 * Die Kopfzeile einer Umgebung (EnvironmentView.vue): Marke zur Startseite,
 * Ordner, „Projekt einrichten …“ und im schmalen Fenster der Knopf für die
 * Seitenleiste. Solange die Schublade offen ist, ist alles außer dem Knopf `inert`.
 */
import { useTemplateRef } from 'vue'
import type { Environment } from '../../../shared/environment'
import { api } from '../app/api'
import { useMessages } from '../i18n'
import AppIcon from './AppIcon.vue'
import BrandLogo from './BrandLogo.vue'
import ProjectSetup from './setup/ProjectSetup.vue'

defineProps<{ environment: Environment; drawerVisible: boolean }>()
const emit = defineEmits<{ toggleSidebar: [] }>()

const t = useMessages()
const sidebarToggle = useTemplateRef('sidebarToggle')
// Im Template gibt es `window` nicht.
const { showStartPage } = api.app
/** Unter Windows steht der Ordner schon im Fenstertitel und in der Fußzeile (U5). */
const showsFolder = api.host.id !== 'win32'

/** Der Fokus kehrt nach dem Schließen der Schublade zum Knopf zurück. */
defineExpose({ focusToggle: () => sidebarToggle.value?.focus() })
</script>

<template>
  <header class="app-header">
    <button type="button" class="brand" :title="t.environment.view.startPage" :inert="drawerVisible" @click="showStartPage()">
      <BrandLogo /> Minimap
    </button>
    <span v-if="showsFolder" class="environment-label" :title="environment.path" :inert="drawerVisible">
      <AppIcon name="folder" /> <span>{{ environment.name }}</span>
    </span>
    <!-- Hinweis und Dialog „Projekt einrichten …“ (app-rahmen/22). -->
    <div class="inert-slot" :inert="drawerVisible">
      <ProjectSetup :environment-name="environment.name" />
    </div>
    <button
      ref="sidebarToggle"
      type="button"
      class="button quiet sidebar-toggle"
      :aria-label="t.sidebar.label"
      aria-controls="environment-explorer"
      :aria-expanded="drawerVisible"
      @click="emit('toggleSidebar')"
    >
      <AppIcon name="panel" />
    </button>
  </header>
</template>

<style scoped>
.app-header {
  grid-area: header;
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 0 18px;
  background: var(--sidebar);
  border-bottom: 1px solid var(--line);
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  padding: 4px 0;
  color: var(--text);
  background: transparent;
  border: 0;
  border-radius: var(--radius-s);
  font-size: var(--text-l);
  font-weight: 720;
  letter-spacing: -.025em;
  cursor: pointer;
}

.brand:hover {
  color: var(--accent);
}

.brand .brand-logo {
  width: 24px;
  height: 24px;
  flex: none;
}

.environment-label {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  padding-left: 18px;
  border-left: 1px solid var(--line);
  color: var(--muted);
  font-size: var(--text-s);
}

.environment-label span {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.sidebar-toggle {
  display: none;
}

/* Umschlag, nur damit die Kopfzeile ohne den Knopf `inert` sein kann. */
.inert-slot { display: contents; }

@media (max-width: 760px) {
  .app-header {
    gap: 11px;
    padding-inline: 12px;
  }

  .environment-label { padding-left: 11px; }

  .sidebar-toggle {
    display: inline-flex;
    flex: none;
    margin-left: auto;
    padding-inline: 8px;
  }
}
</style>
