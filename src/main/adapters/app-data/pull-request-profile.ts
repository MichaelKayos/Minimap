import * as v from 'valibot'
import type { AppData } from '../../ports/app-data'
import type { PullRequestProfile } from '../../ports/pull-request-profile'
import { jsonStore } from './atomic-store'
import { jsonPullRequestWatch } from './pull-request-watch'

export function jsonPullRequests(data: AppData): PullRequestProfile {
  const projects = v.record(v.string(), v.unknown())
  return {
    records: jsonStore(data, 'extension-data/pull-requests/data.json', projects),
    options: jsonStore(data, 'extension-data/pull-requests/settings.json', projects),
    watch: jsonPullRequestWatch(data)
  }
}
