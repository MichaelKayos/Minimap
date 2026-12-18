/**
 * Die Vertrauensfrage je Ordner im Fenster (erweiterungen/11, Q7): Öffnet das Fenster einen Ordner, dessen
 * Erweiterungen unter `.minimap/extensions/` nicht vertraut sind, fragt es einmal (`openFolder`). Gefragt wird nach
 * dem Inhalt: Nach „Nicht starten“ fragt dasselbe nicht wieder von selbst, nach einer Änderung schon, je Erweiterung
 * mit „neu“ oder „geändert“. Der Knopf „Vertrauen…“ der Liste fragt jederzeit (`ask`).
 *
 * „Vertrauen und starten“ vertraut genau den Hashes, nach denen gefragt wurde; was sich seitdem änderte, fragt erneut.
 * Zurücknehmen (`revoke`) beendet die Erweiterungen des Ordners und fragt nicht sofort wieder. Danach liest die Liste
 * neu (Store `user-extensions`); was startet, folgt daraus.
 */
import { defineStore } from 'pinia'
import type { Language } from '../../../shared/i18n'
import { ref } from 'vue'
import { api } from '../app/api'
import { m } from '../composables/use-i18n'
import { reportError } from '../errors/report-error'
import { awaitingTrust, type ExtensionEntry } from '../extensions/extension-view'
import type { LoadedExtension } from '../extensions/user-entries'
import { receiveNotice } from '../frame/window-notices'
import { useUserExtensionsStore } from './user-extensions'

const signature = ({ id, hash }: LoadedExtension): string => `${id} ${hash ?? ''}`

export const useExtensionTrustStore = defineStore('extension-trust', () => {
  const users = useUserExtensionsStore()
  const asking = ref(false)
  /** Wonach dieses Fenster schon fragte, als `<id> <hash>`: Das fragt es nicht wieder von selbst. */
  const asked = new Set<string>()

  /** Die Erweiterungen des Ordners, denen nicht vertraut wird, mit ihrem Hash. */
  const pending = () =>
    users.list.filter(({ place, state, hash }) => place === 'folder' && state.kind === 'untrusted' && hash)
  const remember = () => pending().forEach((one) => asked.add(signature(one)))

  /** Die Einträge, nach denen die Frage fragt. */
  const waiting = (language: Language): ExtensionEntry[] => awaitingTrust(users.entries(language))

  /** Beim Öffnen des Ordners: liest die Liste und fragt, wenn etwas wartet, wonach noch nicht gefragt wurde. */
  async function openFolder(): Promise<void> {
    await users.load()
    if (pending().some((one) => !asked.has(signature(one)))) asking.value = true
  }

  function ask(): void {
    if (pending().length) asking.value = true
  }

  async function answer(trust: boolean): Promise<void> {
    asking.value = false
    const hashes = Object.fromEntries(pending().map(({ id, hash }) => [id, hash ?? '']))
    remember()
    if (!trust) return
    await save('Erweiterungen vertrauen', () => api.userExtensions.trust({ hashes }))
  }

  async function revoke(): Promise<void> {
    await save('Vertrauen zurücknehmen', () => api.userExtensions.revokeTrust())
    remember()
  }

  /** Speichert und liest neu; scheitert das Speichern, sagt es ein leiser Hinweis. */
  async function save(operation: string, call: () => Promise<{ saved: true } | { reason: string }>): Promise<void> {
    try {
      const saved = await call()
      if ('reason' in saved) receiveNotice({ message: m().extensions.trustFailed, calm: true })
    } catch (error) {
      reportError(operation, error)
    }
    await users.load()
  }

  return { asking, waiting, openFolder, ask, answer, revoke }
})
