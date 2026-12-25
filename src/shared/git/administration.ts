import * as v from 'valibot'
import { FULL_HASH } from './history'
import { isSafeRefName } from './ref-name'
export const remoteName = v.pipe(v.string(), v.regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/))
/** Keine Kennwörter, URL-Optionen, lokalen Pfade oder externen Transporthelfer. */
export const endpoint = v.pipe(
  v.string(),
  v.maxLength(2048),
  v.regex(/^(?:https:\/\/[a-zA-Z0-9][\w.-]*(?::[0-9]{1,5})?\/|git@[a-zA-Z0-9][\w.-]*:)[\w.-]+(?:\/[\w.-]+)*\/?$/),
  v.check((value) => !value.split('/').includes('..'))
)
const tag = {
  name: v.pipe(v.string(), v.maxLength(1024), v.check(isSafeRefName)),
  object: v.pipe(v.string(), v.regex(FULL_HASH))
}
const existing = { remote: remoteName, previous: endpoint }
export const adminEdit = v.variant('op', [
  v.object({ op: v.literal('addRemote'), remote: remoteName, url: endpoint }),
  v.object({ op: v.literal('renameRemote'), ...existing, name: remoteName }),
  v.object({ op: v.literal('setRemote'), ...existing, url: endpoint }),
  v.object({ op: v.literal('removeRemote'), ...existing }),
  v.object({ op: v.literal('deleteTag'), ...tag })
])
export const publishTag = v.object({ kind: v.literal('publish-tag'), ...tag, ...existing })
export type AdminEdit = v.InferOutput<typeof adminEdit>
export function adminArgs(edit: AdminEdit) {
  switch (edit.op) {
    case 'addRemote':
      return ['remote', 'add', '--', edit.remote, edit.url]
    case 'renameRemote':
      return ['remote', 'rename', '--', edit.remote, edit.name]
    case 'setRemote':
      return ['remote', 'set-url', '--', edit.remote, edit.url]
    case 'removeRemote':
      return ['remote', 'remove', '--', edit.remote]
    case 'deleteTag':
      return ['update-ref', '--no-deref', '-d', 'refs/tags/' + edit.name, edit.object]
  }
}
