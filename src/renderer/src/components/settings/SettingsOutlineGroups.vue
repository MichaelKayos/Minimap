<script setup lang="ts">
/**
 * Die Gruppen der Gliederung (app-rahmen/84, Entscheidung 3): die Gruppe des gezeigten Abschnitts klappt ihre
 * Unterpunkte auf, der gezeigte Eintrag trägt `aria-current="page"`. Jeder Eintrag ist ein eigener Tab-Stopp.
 */
import { computed } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useSettingsNavigation } from '../../composables/use-settings-navigation'
import { firstSection, groupOf, hasChildren, SETTINGS_GROUPS, type SectionId } from '../../settings/settings-sections'
import { useSettingsPageStore } from '../../stores/settings-page'

const t = useMessages()
const words = computed(() => t.value.settingsPage)
const page = useSettingsPageStore()
const navigation = useSettingsNavigation()
const currentGroup = computed(() => groupOf(page.section))

/** Je Gruppe, was ihr Eintrag zeigt; die des gezeigten Abschnitts mit ihren Unterpunkten. */
const outline = computed(() =>
  navigation.groups.value.map((group) => {
    const shown = currentGroup.value === group
    const children = hasChildren(group)
    const sections: readonly SectionId[] = shown && children ? SETTINGS_GROUPS[group] : []
    return {
      group,
      open: shown && children,
      current: shown && !children ? ('page' as const) : undefined,
      expanded: children ? shown : undefined,
      sections: sections.map((section) => ({
        section,
        current: page.section === section ? ('page' as const) : undefined
      }))
    }
  })
)
</script>

<template>
  <ul>
    <li v-for="item in outline" :key="item.group">
      <button
        type="button"
        :data-group="item.group"
        :class="{ open: item.open }"
        :aria-current="item.current"
        :aria-expanded="item.expanded"
        @click="page.open(firstSection(item.group))"
      >
        {{ words.groups[item.group] }}
      </button>
      <ul v-if="item.open">
        <li v-for="entry in item.sections" :key="entry.section">
          <button
            type="button"
            :data-section="entry.section"
            :aria-current="entry.current"
            @click="page.open(entry.section)"
          >
            {{ words.sections[entry.section] }}
          </button>
        </li>
      </ul>
    </li>
  </ul>
</template>
