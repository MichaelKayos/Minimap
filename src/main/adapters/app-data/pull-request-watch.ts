import { APP_FILES, type AppData } from '../../ports/app-data'
import type { PullRequestWatchStore } from '../../ports/pull-request-watch'
import { usableContent, writeFailure } from '../../ports/stored-content'

/** Anders als die übrigen Bestände ersetzbar: Ein beschädigter Stand kostet nur einen Vergleich, die Datei bleibt als Sicherung. */
export function jsonPullRequestWatch(data: Pick<AppData, 'read' | 'setKey'>): PullRequestWatchStore {
  return {
    read(environment) {
      const read = usableContent(data.read(APP_FILES.pullRequestWatch))
      return read.reason ? { reason: 'unavailable' } : { value: read.value?.[environment] }
    },
    write(environment, state) {
      return !writeFailure(data.setKey(APP_FILES.pullRequestWatch, environment, state))
    }
  }
}
