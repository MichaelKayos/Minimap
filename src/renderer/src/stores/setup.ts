import { defineStore } from 'pinia'
import { api } from '../app/api'

/** Die Einrichtung eines Ordners: Aufrufe, die Daten ändern; Argumente und Antworten gehen unverändert durch. */
export const useSetupStore = defineStore('setup', () => {
  /** Richtet den Ordner ein. */
  function run(input: Parameters<typeof api.setup.run>[0]): ReturnType<typeof api.setup.run> {
    return api.setup.run(input)
  }

  /** Merkt, dass der Dialog für diesen Ordner schon von selbst aufging. */
  function markOffered(): void {
    api.setup.markOffered()
  }

  /** Blendet den Hinweis für diesen Ordner aus. */
  function dismissHint(): void {
    api.setup.dismissHint()
  }

  return { run, markOffered, dismissHint }
})
