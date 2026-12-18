/**
 * Der Entwicklermodus der Erweiterungen im Fenster (erweiterungen/13, Q25, Q36): Schalter und Entwicklungsordner aus
 * dem Hauptprozess (`extension-development.*`); ob dieses Fenster einen Ordner zeigt (`here`). Der Entwicklungsordner
 * ist der Ordner einer Erweiterung und kommt nur aus dem Ordnerdialog des Systems. Nach jeder Änderung liest die Liste der Erweiterungen neu, denn im
 * Entwicklungsordner laden sie ohne Vertrauensfrage.
 *
 * „Neue Erweiterung…“ ist die Session-Vorlage „Neue Erweiterung“: Sie öffnet den Dialog „Neue Session“ mit Name, erster
 * Nachricht und `extension: { id, place: 'folder' }`; so bekommt nur diese Session den Werkzeugsatz „extensions“ für
 * genau diese Erweiterung (erweiterungen/17). Keine Hooks, nichts an der Konfiguration von Claude Code.
 */
import { defineStore } from 'pinia'
import { shallowRef } from 'vue'
import { CLI_NAME } from '../../../shared/plugins/define'
import { api } from '../app/api'
import { m } from '../composables/use-i18n'
import { reportError } from '../errors/report-error'
import { useNewSessionStore } from './new-session'
import { useNoticesStore } from './notices'
import { useUserExtensionsStore } from './user-extensions'

type DevelopmentView = Awaited<ReturnType<typeof api.extensionDevelopment.state>>

/** So lang darf eine Kennung sein (wie `extensionTarget`). */
const ID_LENGTH = 64

export const useExtensionDevelopmentStore = defineStore('extension-development', () => {
  const state = shallowRef<DevelopmentView>({ on: false, here: false })

  async function load(): Promise<void> {
    try {
      state.value = await api.extensionDevelopment.state()
    } catch (error) {
      reportError('Entwicklermodus lesen', error)
    }
  }

  /** Nach einer Änderung: Stand und Liste neu, denn die Ausnahme von der Vertrauensfrage hängt daran. */
  const changed = () => Promise.all([load(), useUserExtensionsStore().load()]).then(() => {})

  async function setOn(on: boolean): Promise<void> {
    const saved = await api.extensionDevelopment.setOn({ on })
    if ('reason' in saved) useNoticesStore().showNotice(m().extensions.developer.failed)
    await changed()
  }

  /** Der Ordnerdialog des Systems; abgebrochen bleibt alles, wie es war. */
  async function chooseFolder(): Promise<void> {
    const chosen = await api.extensionDevelopment.chooseFolder()
    if ('reason' in chosen && chosen.reason === 'cancelled') return
    if ('reason' in chosen) {
      const { notExtensionFolder, failed } = m().extensions.developer
      useNoticesStore().showNotice(chosen.reason === 'not-extension-folder' ? notExtensionFolder : failed)
    }
    await changed()
  }

  /** Die Vorlage „Neue Erweiterung“; `false`, wenn die Kennung nicht taugt. */
  function newExtension(id: string): boolean {
    if (id.length > ID_LENGTH || !CLI_NAME.test(id)) return false
    const { sessionName, prompt } = m().extensions.developer
    useNewSessionStore().openDialog({
      name: sessionName(id),
      prompt: prompt(id),
      extension: { id, place: 'folder' }
    })
    return true
  }

  return { state, load, setOn, chooseFolder, newExtension }
})
