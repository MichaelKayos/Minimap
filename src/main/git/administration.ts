import { revisionMessages } from '../../shared/i18n/git-revision'
import * as v from 'valibot'
import { processLanguage } from '../../shared/i18n/current'
import { endpoint, publishTag, type AdminEdit } from '../../shared/git/administration'
import type { GitAction, GitActionOutcome } from '../../shared/git/git-actions'
import type { GitCli } from '../ports/git-cli'
import { output, failure, type PanelRun } from './panel-run'
import { executePlan } from './operation-plan'
import { publicationFailure } from '../../shared/git/panel-policy'
import { pushRejected } from '../../shared/git/action-outcome'
type Publish = Extract<GitAction, { kind: 'publish-tag' }>
export async function remoteAddress(cli: Pick<GitCli, 'pushUrls'>, root: string, remote: string) {
  const [fetch, push] = await Promise.all(
    [false, true].map(async (write) => output(await cli.pushUrls(root, remote, write))?.replace(/\r?\n$/, ''))
  )
  return fetch === push && v.is(endpoint, fetch) ? fetch : undefined
}
async function tagMatches(run: PanelRun, tag: { name: string; object: string }) {
  const result = output(await run.cli.inspectRepository(run.target.root, { kind: 'tagObject', name: tag.name }))
  return result?.trim() === tag.object
}
export async function adminCurrent(run: PanelRun, edit: AdminEdit) {
  if (edit.op === 'deleteTag') return tagMatches(run, edit)
  if (edit.op === 'addRemote') {
    const list = output(await run.cli.pushRemotes(run.target.root))
    return list !== undefined && !list.split('\n').some((line) => line.startsWith(edit.remote + '\t'))
  }
  return (await remoteAddress(run.cli, run.target.root, edit.remote)) === edit.previous
}
export function adminDescription(edit: AdminEdit) {
  if (edit.op === 'deleteTag') return [edit.name, edit.object].join('\n')
  const previous = 'previous' in edit ? edit.previous : ''
  const next = 'url' in edit ? edit.url : edit.op === 'renameRemote' ? edit.name : ''
  return [edit.remote, previous, next].filter(Boolean).join('\n')
}
export async function sendTag(run: PanelRun, input: Publish): Promise<GitActionOutcome> {
  if (!v.is(publishTag, input)) return failure('refused')
  const { remote, previous, object, name } = input
  const verify = async () =>
    (await tagMatches(run, input)) && (await remoteAddress(run.cli, run.target.root, remote)) === previous
  const title = revisionMessages[processLanguage()].admin.publishTag
  const body = [remote, previous, 'refs/tags/' + name, object].join('\n')
  return executePlan(run, { title, body, action: title }, verify, async (check) => {
    const result = await run.launch(
      [
        '-c',
        'protocol.allow=never',
        '-c',
        'protocol.https.allow=always',
        '-c',
        'protocol.ssh.allow=always',
        '-c',
        'push.followTags=false',
        '-c',
        'remote.' + remote + '.mirror=false',
        'push',
        '--porcelain',
        '--no-follow-tags',
        '--recurse-submodules=no',
        '--',
        remote,
        object + ':refs/tags/' + name
      ],
      check,
      { publishing: true }
    )
    if ('reason' in result) return failure(publicationFailure(result.reason))
    if (result.exitCode === 0) return { ok: true }
    return failure(pushRejected(result.output) ? 'rejected' : 'failed')
  })
}
