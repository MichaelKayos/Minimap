<script setup lang="ts">
/**
 * Die Gliederung der Seite Einstellungen in der Seitenleiste (app-rahmen/75, Entscheidung
 * 26): je Gruppe ein Eintrag, der zu ihr springt; die sichtbare Gruppe trägt
 * `aria-current="location"`. Ein Tabstopp mit Pfeiltasten wie jede Liste der
 * Seitenleiste (`SidebarPlaceList.vue`).
 */
import { computed, useTemplateRef } from 'vue'
import { useMessages } from '../../composables/use-i18n'
import { useSidebarActions } from '../../composables/use-sidebar-actions'
import { isSettingsGroup, outlineRows } from '../../settings/settings-groups'
import { useSettingsPageStore } from '../../stores/settings-page'
import SidebarPlaceList from '../frame/SidebarPlaceList.vue'

const t = useMessages()
const page = useSettingsPageStore()
const actions = useSidebarActions()
const list = useTemplateRef('list')

const rows = computed(() => outlineRows(t.value.settingsPage.groups, page.visible))

function open(key: string): void {
  if (isSettingsGroup(key)) void actions.settings(key)
}

defineExpose({ focusList: () => list.value?.focusList() })
</script>

<template>
  <SidebarPlaceList
    ref="list"
    :rows="rows"
    :label="t.sidebar.ribbon.settings"
    empty=""
    current-token="location"
    @open="open"
  />
</template>
