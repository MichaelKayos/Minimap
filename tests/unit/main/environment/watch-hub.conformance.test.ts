/**
 * Der Verteiler (architecture/137) besteht die Suite des Ports `FileWatcher` gegen echte Ordner: einmal mit der eigenen
 * Wurzel je Verbraucher, einmal unter einer angemeldeten Wurzel darüber, wie ein Ordner einer offenen Umgebung.
 */
import { realpathSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { chokidarFileWatcher, realPathOf } from '@src/main/adapters/chokidar/file-watcher'
import { createWatchHubs } from '@src/main/environment'
import { fileWatcherConformance } from '@tests/file-watcher/conformance'

fileWatcherConformance('Verteiler, eigene Wurzel', () =>
  createWatchHubs({ watcher: chokidarFileWatcher({ checkMs: 100 }), realpath: realPathOf })
)

fileWatcherConformance('Verteiler, unter einer angemeldeten Wurzel', () => {
  const hubs = createWatchHubs({ watcher: chokidarFileWatcher({ checkMs: 100 }), realpath: realPathOf })
  hubs.anchor(realpathSync(tmpdir()))
  return hubs
})
