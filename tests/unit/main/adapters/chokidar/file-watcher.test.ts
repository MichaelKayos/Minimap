/**
 * Konformität des chokidar-Adapters zum Port `FileWatcher`, gegen echte
 * Ordner. Die Fälle stehen in `tests/file-watcher/conformance.ts`.
 */
import { chokidarFileWatcher } from '../../../../../src/main/adapters/chokidar/file-watcher'
import { fileWatcherConformance } from '../../../../file-watcher/conformance'

fileWatcherConformance('chokidar', () => chokidarFileWatcher({ checkMs: 100 }))
