/** PRs anderer Plattformen im Profil (azure-devops/06): Eine unlesbare Zeile nimmt die übrigen nicht mit. */
import * as v from 'valibot'
import { expect, it } from 'vitest'
import { newRecord } from '@src/main/pull-requests/records'
import { remoteToStore, storedOthers } from '@src/main/pull-requests/stored-remote'
import type { PullRequest } from '@src/shared/pull-requests'

const input = { contextId: 'c', title: 'CSV', description: '', tickets: [], branch: 'feature/csv', base: 'main' }
const platform = { number: 12, url: '', draft: false, head: 'a', labels: [], author: 'Alex', repository: 'n/App/app' }
const azure: PullRequest = { ...newRecord('azure', input), platform: { ...platform, kind: 'azure-devops' } }

it('liest zurück, was es schrieb, und lässt nur unlesbare Zeilen weg', () => {
  const { remote, others } = remoteToStore([azure])
  expect(remote).toEqual([])
  expect(v.parse(storedOthers, [{ id: 'kaputt' }, ...others, 7])).toEqual([azure])
})
it('gilt fehlend oder unlesbar als leer', () => {
  expect(v.parse(storedOthers, undefined)).toEqual([])
  expect(v.parse(storedOthers, 'x')).toEqual([])
})
