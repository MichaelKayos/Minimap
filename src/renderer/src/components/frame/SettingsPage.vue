<script setup lang="ts">
/**
 * Die Seite „Einstellungen“ (app-rahmen/65, 75; Plan `.scratch/app-rahmen/specs/seitenleiste.md`,
 * Entscheidungen 15, 21 bis 26): geöffnet über den Knopf unten im Ribbon und „Gehe zu“. Je
 * Gruppe ein Abschnitt mit `h2` und fester ID in der Reihenfolge aus `settings/settings-groups.ts`.
 * Ohne Sprung bekommt das `h1` beim Erscheinen den Fokus (`MainPages.vue`), mit Sprung das
 * `h2` der Gruppe (`use-settings-sections.ts`). Innerer Zustand (Breiten, gemerkte Bereiche,
 * Darstellungsumschalter) steht hier nicht (Entscheidung 15, 22). Verlässt man die Seite, hängt
 * sie aus, und ein ungespeicherter Entwurf der Anbieter fällt ohne Rückfrage weg (Entscheidung 28).
 */
import { useTemplateRef, type Component } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useSettingsSections } from '../../composables/use-settings-sections'
import { SETTINGS_GROUPS, settingsGroupId, type SettingsGroup } from '../../settings/settings-groups'
import SettingsDocuments from '../settings/SettingsDocuments.vue'
import SettingsExtensionsGroup from '../settings/SettingsExtensionsGroup.vue'
import SettingsFolder from '../settings/SettingsFolder.vue'
import SettingsGeneral from '../settings/SettingsGeneral.vue'
import SettingsProviders from '../settings/SettingsProviders.vue'
import '../settings/settings.css'

const t = useMessages()
const body = useTemplateRef<HTMLElement>('body')
const { onScroll } = useSettingsSections(body)

/** Je Gruppe ihr Inhalt. */
const groups: Record<SettingsGroup, Component> = {
  general: SettingsGeneral,
  documents: SettingsDocuments,
  providers: SettingsProviders,
  folder: SettingsFolder,
  extensions: SettingsExtensionsGroup
}
</script>

<template>
  <section class="page settings-page">
    <header>
      <h1 class="page-title">{{ t.sidebar.ribbon.settings }}</h1>
    </header>
    <div ref="body" class="body" @scroll.passive="onScroll">
      <section
        v-for="group in SETTINGS_GROUPS"
        :id="settingsGroupId(group)"
        :key="group"
        class="settings-group"
        :data-group="group"
        :aria-labelledby="`${settingsGroupId(group)}-heading`"
      >
        <h2 :id="`${settingsGroupId(group)}-heading`" tabindex="-1">{{ t.settingsPage.groups[group] }}</h2>
        <component :is="groups[group]" />
      </section>
    </div>
  </section>
</template>
