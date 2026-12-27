<script setup lang="ts">
/**
 * Der Clickdummy mcp-server/02: das echte Fenster der App (`App.vue`) mit der echten Seite Einstellungen. Seit 07
 * steht die Gruppe „MCP-Server“ mit *Endpunkt* und *Server* in der App (`SettingsMcpServerGroup.vue`), seit 08 auch
 * *Im Projekt*, seit 09 zuletzt *Ohne laufende App (stdio)* mit der MCP-Konfiguration der Inbox (`InboxConnections.vue`
 * aus ihrem Renderer-Teil); sie liest Endpunkt und Projektdatei über den falschen Transport (endpunkt.ts, projekt.ts).
 * Der Rahmen klickt nach einem Wechsel des Zustands nur noch auf, was der Zustand offen zeigt. Was die App schreiben
 * würde, steht im Protokoll des Panels. Der ruhige Hinweis „Port belegt“ geht über den echten Weg der
 * Hinweise des Hauptprozesses (`receiveNotice`) in den Stapel unten rechts.
 */
import { nextTick, watch } from 'vue'
import App from '@src/renderer/src/App.vue'
import { m } from '@src/renderer/src/composables/use-i18n'
import { usePluginStates } from '@src/renderer/src/composables/use-plugin-states'
import { useSidebarActions } from '@src/renderer/src/composables/use-sidebar-actions'
import { receiveNotice } from '@src/renderer/src/frame/window-notices'
import { useMcpProjectStore } from '@src/renderer/src/stores/mcp-project'
import { useClickdummy } from '@clickdummy/kit'
import { allAs, DEFAULT_PORT } from './daten'
import { clickdummyEndpoint } from './endpunkt'
import { clickdummyProject } from './projekt'
import { scenarioOf, sectionOf, type Scenario } from './zustaende'

/** Die Gruppe „MCP-Server“ als Abschnitt der Seite Einstellungen (seit app-rahmen/84 ein Abschnitt zur Zeit). */
const GROUP = '.settings-page[data-section="mcp-server"]'

const { state, isOn } = useClickdummy()
const actions = useSidebarActions()
const endpoint = clickdummyEndpoint()
const project = clickdummyProject()
const projectStore = useMcpProjectStore()
const plugins = usePluginStates()

/** Wartet, bis ein Element da ist; davor geht kein Sprung. */
async function until(selector: string): Promise<HTMLElement | null> {
  for (let tries = 0; tries < 200 && !document.querySelector(selector); tries++) {
    await new Promise((resolve) => setTimeout(resolve, 25))
  }
  return document.querySelector<HTMLElement>(selector)
}

/** Rollt die Gruppe (oder einen ihrer Abschnitte) nach oben und gibt der Überschrift den Fokus. */
async function showGroup(section?: string): Promise<void> {
  const group = await until(`${GROUP} .mcp-server`)
  const at = section ? document.querySelector(`${GROUP} [data-section="${section}"]`) : group
  at?.scrollIntoView({ block: 'start' })
  document.querySelector<HTMLElement>(`${GROUP} h1`)?.focus({ preventScroll: true })
}

/** Klappt Server oder *stdio* des Zustands auf und öffnet Rückfrage oder Diff, mit Klicks wie ein Nutzer. */
async function openDetails(next: Scenario): Promise<void> {
  if (next.stdio) (await until(`${GROUP} [data-section="stdio"] button[aria-expanded="false"]`))?.click()
  if (next.expanded) (await until(`${GROUP} [data-server="${next.expanded}"] .actions button`))?.click()
  if (next.dialog === 'renew') (await until(`${GROUP} [aria-haspopup="dialog"]`))?.click()
  if (next.dialog === 'setup' || next.dialog === 'remove') {
    const head = await until(`${GROUP} [data-section="project"] .file-head`)
    const buttons = head?.querySelectorAll<HTMLButtonElement>('button') ?? []
    ;(next.dialog === 'remove' ? buttons[buttons.length - 1] : buttons[0])?.click()
  }
}

/** Zeigt den Ort des Zustands: das Raster mit dem Hinweis, die Inbox-Einstellungen mit dem Verweis oder die Gruppe. */
async function show(name: string, next: Scenario): Promise<void> {
  if (next.notice) {
    await actions.leaveSettings()
    await nextTick()
    receiveNotice({ message: m().mcpServer.startupPortInUse(DEFAULT_PORT), calm: true })
  } else if (next.inboxLink) {
    // Seit app-rahmen/87 steht der Verweis unter Inbox › Verbindungen und Diagnose auf der Seite Einstellungen.
    await actions.settings('inbox-connections')
  } else {
    await actions.settings('mcp-server')
    await nextTick()
    await showGroup(sectionOf[name])
    await openDetails(next)
  }
}

watch(
  state,
  async (name) => {
    const next = scenarioOf(name)
    endpoint.apply({ endpoint: next.endpoint, disabled: next.disabled ?? [] })
    // Randfall: Die Inbox ist in der Liste der Erweiterungen aus, ihr Teil unter *stdio* fehlt mit ihr.
    if (isOn('inbox-aus')) plugins.setEnabled('inbox', false)
    await until('.environment')
    project.apply(
      next.project && {
        exists: !isOn('keine-datei'),
        entries: isOn('keine-datei') ? allAs('missing') : { ...next.project }
      }
    )
    // Wie nach einem Wechsel der Umgebung: Der Abschnitt liest die Datei neu.
    await projectStore.load()
    await show(name, next)
  },
  { immediate: true }
)
</script>

<template>
  <App />
</template>
