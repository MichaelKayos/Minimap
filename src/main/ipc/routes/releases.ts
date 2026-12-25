/**
 * Die Release-Dateien (ADR 0042) für die Umgebung des Fensters, das fragt. Ohne Umgebung `folder-not-open`, und nichts
 * wird gelesen, beobachtet oder geschrieben.
 */
import { releases as contract } from '../../../shared/contract/releases'
import type { Disposable } from '../../ports/disposable'
import type { WindowRegistry } from '../../ports/window-registry'
import type { Releases } from '../../releases'
import type { AppRouter } from '../sender'

interface ReleaseRouteParts {
  releases: Omit<Releases, 'dispose'>
  registry: Pick<WindowRegistry, 'environmentOf'>
}

const notOpen = { reason: 'folder-not-open' } as const
const noFile = { ...notOpen, fileName: null }

export function routeReleases(router: AppRouter, { releases, registry }: ReleaseRouteParts): Disposable {
  return router.area(contract, {
    watch: (_input, sender) => {
      const environment = registry.environmentOf(sender)?.path
      if (environment) releases.watch(environment, sender)
    },
    unwatch: (_input, sender) => releases.unwatch(sender),
    previewCreate: async (release, sender) => {
      const environment = registry.environmentOf(sender)?.path
      return environment ? releases.previewCreate(environment, release) : notOpen
    },
    create: async (release, sender) => {
      const environment = registry.environmentOf(sender)?.path
      return environment ? releases.create(environment, release) : notOpen
    },
    preview: async (changes, sender) => {
      const environment = registry.environmentOf(sender)?.path
      return environment ? releases.preview(environment, changes) : noFile
    },
    save: async (changes, sender) => {
      const environment = registry.environmentOf(sender)?.path
      return environment ? releases.save(environment, changes) : { ...noFile, written: [] }
    }
  })
}
