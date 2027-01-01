/**
 * Haupt-Teil der Kern-Erweiterung Checks (checks/04, ADR 0068): Er gibt der Bibliothek der Workflows die übersetzten
 * Checks (`workflowDefinitions`) und beantwortet die Operationen `checks.*`. Er startet, liest und bricht nichts selbst
 * ab; das tun die Operationen `workflows.*` hinter dem Tor.
 */
import { checks, checksWithContract } from '../../../../shared/plugins/checks/contract'
import type { AbsolutePath } from '../../../../shared/brands'
import { measured } from '../../../../shared/checks/measurements'
import { checkResult } from '../../../../shared/checks/results'
import { checkSources, createMeasurements, pullReading, readProjectChecks } from '../../../checks'
import { pathPlatformFor } from '../../../../shared/path-containment'
import { checksPlugin } from '../../../../shared/plugins/checks'
import type { AgentApiGate } from '../../../agent-api'
import type { GitCheckout, GitWorkflow, GitWorktrees } from '../../../ports/git'
import type { EnvironmentFiles } from '../../../ports/environment-files'
import type { HostPlatform } from '../../../ports/host-platform'
import type { WindowRegistry } from '../../../ports/window-registry'
import { askGate, type AgentOperationParts } from '../../routes/agent-operations'
import type { ConnectionScopes } from '../../../page/connection-scope'
import type { CoreContext } from '../core-context'
import type { CoreFields } from '../core-fields'
import { defineMainPlugin } from '../define'
import { changedFilesIn } from './changed-files'
import { checkDocument } from './document'
import { checkFolder, checkFolders } from './folder'
import { checkHandlers } from './operations'
import { saveOpenGroup } from './open-groups'
import { pullCheckChange } from './pull-changes'
import { projectStanding } from './standing'

interface ChecksCore {
  files: EnvironmentFiles
  git: {
    workflow: Pick<
      GitWorkflow,
      'namesAt' | 'textAt' | 'tip' | 'remoteTip' | 'listWorktrees' | 'changedFiles' | 'committable' | 'publishFile'
    >
    checkout: Pick<GitCheckout, 'state'>
  }
  extensionGate: AgentApiGate['forExtension']
  agentGate: AgentOperationParts['gate']
  registry: Pick<WindowRegistry, 'environmentOf'>
  scopes: Pick<ConnectionScopes, 'scopeOf'>
  worktrees: Pick<GitWorktrees, 'rootsOf'>
  platform: Pick<HostPlatform, 'id'>
}

type Context = CoreContext<ChecksCore>

/** Ausdrücklich genannt: Der Linter leitet den Dienst hier sonst als `any` ab, anders als die Typprüfung. */
type Standing = { readonly provided: { readonly standing: ReturnType<typeof projectStanding> } }

/** Der Commit und ob noch etwas anderes im Ordner steht, bevor ein Check darin läuft; auch ohne Fenster. */
async function originIn({ git }: ChecksCore, environment: AbsolutePath) {
  const read = await git.checkout.state(environment, undefined).catch(() => undefined)
  if (!read || 'reason' in read || !read.value.head) return undefined
  const { head, status } = read.value
  return { commit: head, ...(status !== 'clean' && { uncommitted: true as const }) }
}

export const checksMain = defineMainPlugin(checksWithContract, {
  fields: {
    files: true,
    git: {
      workflow: {
        ...{ namesAt: true, textAt: true, tip: true, remoteTip: true, listWorktrees: true },
        ...{ changedFiles: true, committable: true, publishFile: true }
      },
      checkout: { state: true }
    },
    extensionGate: true,
    agentGate: true,
    registry: { environmentOf: true },
    scopes: { scopeOf: true },
    worktrees: { rootsOf: true },
    platform: { id: true }
  } satisfies CoreFields<ChecksCore>,
  provides(context: Context) {
    const { files, git, extensionGate, worktrees, platform } = context.core
    const measurements = createMeasurements(() => context.api.data)
    const pathPlatform = pathPlatformFor(platform.id)
    const pulls = pullReading(git.workflow, pathPlatform)
    const foldersOf = checkFolders(worktrees)
    return {
      ...{ files, measurements, changedIn: changedFilesIn(git.workflow) },
      places: { folderOf: checkFolder(worktrees, pathPlatform), foldersOf, pulls },
      originOf: (environment: AbsolutePath) => originIn(context.core, environment),
      standing: projectStanding({
        ...{ files, measurements, pulls, foldersOf, git: git.workflow },
        change: pullCheckChange({ files, pulls, foldersOf, git: git.workflow }),
        document: checkDocument({ files, pulls, foldersOf, measurements, git: git.workflow }),
        saveGroup: saveOpenGroup(files),
        originOf: (environment) => originIn(context.core, environment),
        gate: extensionGate(checksPlugin.id)
      })
    }
  },
  capabilities: { 'project-checks': ({ provided }: Standing) => provided.standing },
  routes: (router, { core }) => ({
    checks: router.area(checks, {
      metrics: askGate({ gate: core.agentGate, registry: core.registry, scopeOf: core.scopes.scopeOf }, checks.metrics)
    })
  }),
  operations: ({ provided: { files, measurements, originOf, changedIn, places } }) =>
    checkHandlers(files, measurements, originOf, changedIn, places),
  contributes: {
    workflowDefinitions: ({ provided: { places } }) => ({
      async of(files, environment) {
        const pull = (await places.pulls.own(files, environment))?.id
        const read = await readProjectChecks(files, environment, { pull })
        return 'reason' in read ? [] : read.checks.map(({ definition }) => definition)
      },
      sources: async (files, environment, version) =>
        checkSources(files, environment, version, (await places.pulls.own(files, environment))?.id)
    }),
    // Das Journal behält beendete Läufe nur eine Zeit lang; ihre Zeiten bleiben hier.
    workflowRunEnded({ provided: { measurements } }, environment, report) {
      const result = checkResult(report, [], false)
      const one = result && measured(result)
      if (one) void measurements.add(environment, one)
    }
  }
})
