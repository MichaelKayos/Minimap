/**
 * Der Wächter (Port `FileWatcher`) für Tests, von Hand bedient (architecture/91): Der
 * Test löst das Ereignis aus, das das Dateisystem sonst nach unbestimmter Zeit
 * melden würde. Ein Fake für alle Aufrufer; der echte Adapter hat seine eigene
 * Konformitätssuite (`tests/file-watcher/`).
 */
import { join } from 'node:path'
import type { FileWatch, FileWatcher, WatchEvent, WatchRule } from '../../src/main/ports/file-watcher'

/** Eine Beobachtung: wo, mit welcher Regel, und ob sie beendet ist. */
export interface FakeWatch extends FileWatch {
  readonly root: string
  readonly rule: WatchRule
  readonly closed: boolean
  /** Meldet ein Ereignis, solange die Beobachtung läuft. */
  emit(event: WatchEvent): void
  /** `touched` am Eintrag `name` unter der Wurzel, ohne Namen an der Wurzel selbst. */
  touch(name?: string): void
  rescan(): void
}

export interface FakeFileWatcher extends FileWatcher {
  /** Alle Beobachtungen in der Reihenfolge ihres Beginns, auch die beendeten. */
  readonly watches: FakeWatch[]
  /** Die jüngste laufende Beobachtung dieser Wurzel (Pfadtrenner gleich welcher Art). */
  at(root: string): FakeWatch | undefined
}

interface FakeOptions {
  /**
   * `true` (Standard): Wie der echte Wächter meldet jede Beobachtung kurz nach
   * dem Beginn `ready`. `false`: Der Test meldet es selbst.
   */
  ready?: boolean
}

const slashed = (path: string): string => path.replace(/\\/g, '/')

export function fakeFileWatcher({ ready = true }: FakeOptions = {}): FakeFileWatcher {
  const watches: FakeWatch[] = []
  return {
    watches,
    at: (root) => watches.findLast((watch) => !watch.closed && slashed(watch.root) === slashed(root)),
    watch(root, rule, on) {
      let closed = false
      const watch: FakeWatch = {
        root,
        rule,
        get closed() {
          return closed
        },
        emit(event) {
          if (!closed) on(event)
        },
        touch(name) {
          watch.emit({ kind: 'touched', path: name === undefined ? root : join(root, name) })
        },
        rescan() {
          watch.emit({ kind: 'rescan' })
        },
        close() {
          closed = true
        }
      }
      watches.push(watch)
      if (ready) queueMicrotask(() => watch.emit({ kind: 'ready' }))
      return watch
    }
  }
}
