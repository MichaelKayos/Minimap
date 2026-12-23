/**
 * Versionshistorie und erneute Prüfung im App-Rahmen (agent-driven-interactions/17), englische Fassung.
 */
import type { InteractionVersionsMessages } from '../de/interaction-versions'

export const interactionVersions: InteractionVersionsMessages = {
  history: 'Version history',
  entry: (version: number) => `Version ${version}`,
  current: 'Current',
  restoredFrom: (version: number) => `Restored from version ${version}`,
  compare: 'Compare',
  diff: (version: number, current: number) => `Version ${version} to version ${current}`,
  unchanged: 'No differences',
  restore: 'Open as new version',
  restored: (version: number) => `Restored as version ${version}`,
  loading: 'Loading versions',
  close: 'Close',
  recheck: (count: number) => (count === 1 ? '1 answer to review again' : `${count} answers to review again`),
  recheckOne: 'Review again',
  reviewed: 'Reviewed',
  failed: {
    conflict: 'A newer version exists',
    closed: 'Already answered',
    unsupported: 'Not available for custom pages',
    other: 'Not possible'
  }
}
