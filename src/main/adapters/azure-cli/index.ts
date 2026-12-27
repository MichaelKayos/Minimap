/**
 * Adapter zum Port `AzureDevOps` über die `az` CLI mit der Erweiterung `azure-devops` (azure-devops/02, ADR 0057). Jeder
 * Vorgang hat feste Argumente. Die Adresse entsteht nur aus dem geprüften Namen; `az` schickt die Anmeldung an jede
 * Adresse, die es als `--org` bekommt. Es installiert nichts und meldet niemanden an.
 */
import * as v from 'valibot'
import { checkedConnection, organizationUrl, type AzureConnection } from '../../../shared/azure-devops/connection'
import { isSafeRefName } from '../../../shared/git/ref-name'
import { isRepository } from '../../../shared/azure-devops/origin'
import { teamIdSchema } from '../../../shared/azure-devops/teams'
import {
  POLICIES_AT_ONCE,
  PULL_REQUESTS_AT_ONCE,
  RUNS_AT_ONCE,
  type AzureAnswer,
  type AzureDevOps
} from '../../ports/azure-devops'
import type { PlatformId } from '../../ports/host-platform'
import * as answers from './pull-requests'
import { refusalOf } from './refusal'
import { API_VERSION, AZURE_DEVOPS_RESOURCE, createAzRunner, parsedJson } from './runner'
import type { AzRunner, AzureCliOptions } from './runner'
import { teamAreasAnswer, teamIterationAnswer, teamsAnswer } from './teams'
import {
  batchBody,
  idsAnswer,
  itemsAnswer,
  openQuery,
  standingsAnswer,
  standingsBody,
  textFieldsAnswer,
  typesAnswer
} from './work-items'

export type { AzureCliOptions } from './runner'

const NO_DETECT = ['--detect', 'false']
const versionSchema = v.looseObject({ extensions: v.optional(v.record(v.string(), v.unknown()), {}) })
const projectAnswer = v.object({ id: v.string(), name: v.string() })

/**
 * Die Argumente der Verbindung, oder `undefined`: `az` ersetzt einen Wert, der mit `@` beginnt, durch den Inhalt der
 * genannten Datei, auch hinter `=`. Das Schema lässt kein `@` durch; geprüft wird hier noch einmal, direkt vor dem Aufruf.
 * Mit `=` ist ein Wert mit `-` am Anfang keine Option.
 */
function target(connection: AzureConnection): { org: string; project: string } | undefined {
  const checked = checkedConnection(connection)
  if (!checked) return undefined
  return { org: `--org=${organizationUrl(checked.organization)}`, project: checked.project }
}

export const azureCliOn = (system: PlatformId, options: AzureCliOptions): AzureDevOps =>
  azureCliWith(createAzRunner(system, options))

export function azureCliWith(runner: AzRunner): AzureDevOps {
  const { withBody } = runner

  /** Ein Aufruf mit JSON als Antwort. */
  async function read<S extends v.GenericSchema>(
    args: readonly string[],
    answer: S,
    signal: AbortSignal
  ): Promise<AzureAnswer<v.InferOutput<S>>> {
    const run = await runner.run(args, signal)
    if ('reason' in run) return { reason: run.reason }
    if (run.exitCode !== 0) return { reason: refusalOf(run.stderr) }
    const value = v.safeParse(answer, parsedJson(run.stdout))
    return value.success ? { value: value.output } : { reason: 'unavailable' }
  }

  /**
   * `az devops invoke` für Work Items: `resource` und `extra` stehen fest im Adapter, nie kommt etwas davon von außen. Mit
   * `body` ist es ein POST; die beiden Ressourcen, die es dafür gibt, lesen nur.
   */
  async function workItemCall<S extends v.GenericSchema>(
    connection: AzureConnection,
    resource: 'workItemTypes' | 'fields' | 'wiql' | 'workItemsBatch',
    call: { body?: unknown; extra?: readonly string[] },
    answer: S,
    signal: AbortSignal
  ): Promise<AzureAnswer<v.InferOutput<S>>> {
    const at = target(connection)
    if (!at) return { reason: 'unavailable' }
    const args = [
      'devops',
      'invoke',
      at.org,
      '--area=wit',
      `--resource=${resource}`,
      `--route-parameters=project=${at.project}`,
      ...(call.extra ?? []),
      `--api-version=${API_VERSION}`,
      ...NO_DETECT
    ]
    if (call.body === undefined) return read(args, answer, signal)
    const post = (file: string) => read([...args, '--http-method=POST', `--in-file=${file}`], answer, signal)
    return (await withBody(call.body, post)) ?? { reason: 'unavailable' }
  }

  /** Was zu einem Team gehört, über `invoke`; an `az` geht nur seine Kennung. */
  async function ofTeam<S extends v.GenericSchema>(
    connection: AzureConnection,
    team: string,
    resource: 'teamfieldvalues' | 'teamsettings',
    answer: S,
    signal: AbortSignal
  ): Promise<AzureAnswer<v.InferOutput<S>>> {
    const at = target(connection)
    if (!at || !v.is(teamIdSchema, team)) return { reason: 'unavailable' }
    const route = ['--route-parameters', `project=${at.project}`, `team=${team}`]
    const args = ['devops', 'invoke', at.org, '--area=work', `--resource=${resource}`, ...route]
    return read([...args, `--api-version=${API_VERSION}`, ...NO_DETECT], answer, signal)
  }

  /** Ein GET mit der Anmeldung von `az login`; der Pfad steht fest im Adapter, die Adresse entsteht aus dem geprüften Namen. */
  function rest<S extends v.GenericSchema>(
    organization: string,
    path: 'connectionData?api-version=7.1-preview' | 'projects?api-version=7.1&$top=1',
    answer: S,
    signal: AbortSignal
  ) {
    const url = `--url=${organizationUrl(organization)}/_apis/${path}`
    return read(['rest', '--method=get', `--resource=${AZURE_DEVOPS_RESOURCE}`, url], answer, signal)
  }

  /** Was zu einem PR gehört, über `invoke`. */
  async function ofPullRequest<S extends v.GenericSchema>(
    connection: AzureConnection,
    repository: string,
    number: number,
    resource: 'pullRequestThreads' | 'pullRequestStatuses' | 'pullRequestIterations',
    answer: S,
    signal: AbortSignal
  ): Promise<AzureAnswer<v.InferOutput<S>>> {
    const at = target(connection)
    if (!at || !isRepository(repository)) return { reason: 'unavailable' }
    const route = [`project=${at.project}`, `repositoryId=${repository}`, `pullRequestId=${number}`]
    const args = ['devops', 'invoke', at.org, '--area=git', `--resource=${resource}`, '--route-parameters', ...route]
    return read([...args, `--api-version=${API_VERSION}`, ...NO_DETECT], answer, signal)
  }

  /** `az repos …` in einem Repository; `undefined`, wenn dessen Name die Regeln verletzt. */
  function repositoryArgs(connection: AzureConnection, repository: string): string[] | undefined {
    const at = target(connection)
    if (!at || !isRepository(repository)) return undefined
    return [at.org, `--project=${at.project}`, `--repository=${repository}`, ...NO_DETECT]
  }

  return {
    async project(connection, signal) {
      const at = target(connection)
      if (!at) return { reason: 'unavailable' }
      const version = await read(['version'], versionSchema, signal)
      if ('reason' in version) return version
      if (!('azure-devops' in version.value.extensions)) return { reason: 'extension-missing' }
      const args = ['devops', 'project', 'show', at.org, `--project=${at.project}`, ...NO_DETECT]
      return read(args, projectAnswer, signal)
    },
    workItemTypes: (connection, signal) => workItemCall(connection, 'workItemTypes', {}, typesAnswer, signal),
    openWorkItemIds(connection, types, limit, signal) {
      const call = { body: { query: openQuery(types) }, extra: [`--query-parameters=$top=${limit}`] }
      return workItemCall(connection, 'wiql', call, idsAnswer, signal)
    },
    workItemTextFields: (connection, signal) => workItemCall(connection, 'fields', {}, textFieldsAnswer, signal),
    workItems: (connection, ids, texts, signal) =>
      workItemCall(connection, 'workItemsBatch', { body: batchBody(ids, texts) }, itemsAnswer, signal),
    workItemStandings: (connection, ids, signal) =>
      workItemCall(connection, 'workItemsBatch', { body: standingsBody(ids) }, standingsAnswer, signal),
    async teams(connection, limit, signal) {
      const at = target(connection)
      if (!at) return { reason: 'unavailable' }
      // Nicht über `invoke`: Dort nennt der Dienst die Teams aller Projekte der Organisation.
      const args = ['devops', 'team', 'list', at.org, `--project=${at.project}`, `--top=${limit}`, ...NO_DETECT]
      return read(args, teamsAnswer, signal)
    },
    async teamScope(connection, team, signal) {
      const [areas, iteration] = await Promise.all([
        ofTeam(connection, team, 'teamfieldvalues', teamAreasAnswer, signal),
        ofTeam(connection, team, 'teamsettings', teamIterationAnswer, signal)
      ])
      if ('reason' in areas) return areas
      if ('reason' in iteration) return iteration
      return { value: areas.value && { areas: areas.value, iteration: iteration.value } }
    },
    async pullRequests(connection, repository, { status, skip, between }, signal) {
      const at = repositoryArgs(connection, repository)
      if (!at) return { reason: 'unavailable' }
      if (between && !(isSafeRefName(between.source) && isSafeRefName(between.target))) return { reason: 'unavailable' }
      const branches = between
        ? [`--source-branch=refs/heads/${between.source}`, `--target-branch=refs/heads/${between.target}`]
        : []
      const page = [`--status=${status}`, `--top=${PULL_REQUESTS_AT_ONCE}`, `--skip=${skip}`, ...branches]
      return read(['repos', 'pr', 'list', ...at, ...page], answers.pullRequestsAnswer, signal)
    },
    async pullRequest(connection, number, signal) {
      const at = target(connection)
      if (!at) return { reason: 'unavailable' }
      return read(['repos', 'pr', 'show', at.org, `--id=${number}`, ...NO_DETECT], answers.pullRequestAnswer, signal)
    },
    pullRequestThreads: (connection, repository, number, signal) =>
      ofPullRequest(connection, repository, number, 'pullRequestThreads', answers.threadsAnswer, signal),
    async pullRequestPolicies(connection, number, signal) {
      const at = target(connection)
      if (!at) return { reason: 'unavailable' }
      const args = ['repos', 'pr', 'policy', 'list', at.org, `--id=${number}`, `--top=${POLICIES_AT_ONCE}`]
      return read([...args, ...NO_DETECT], answers.policiesAnswer, signal)
    },
    async pullRequestRuns(connection, number, signal) {
      const at = target(connection)
      if (!at) return { reason: 'unavailable' }
      const which = [`--branch=refs/pull/${number}/merge`, `--top=${RUNS_AT_ONCE}`, '--query-order=QueueTimeDesc']
      const args = ['pipelines', 'runs', 'list', at.org, `--project=${at.project}`, ...which]
      return read([...args, ...NO_DETECT], answers.runsAnswer, signal)
    },
    pullRequestStatuses: (connection, repository, number, signal) =>
      ofPullRequest(connection, repository, number, 'pullRequestStatuses', answers.statusesAnswer, signal),
    pullRequestIteration: (connection, repository, number, signal) =>
      ofPullRequest(connection, repository, number, 'pullRequestIterations', answers.iterationAnswer, signal),
    async branchTip(connection, repository, branch, signal) {
      const at = repositoryArgs(connection, repository)
      if (!at || !isSafeRefName(branch)) return { reason: 'unavailable' }
      return read(['repos', 'ref', 'list', ...at, `--filter=heads/${branch}`], answers.tipAnswer(branch), signal)
    },
    async account(connection, signal) {
      const checked = checkedConnection(connection)
      if (!checked) return { reason: 'unavailable' }
      // `az devops` nimmt zuerst die Anmeldung von `az login`, mit der es ein Projekt lesen kann, erst dann ein Token.
      // Nur wenn sie das hier kann, ist das Konto von `az rest` auch das, mit dem es liest und schreibt.
      const [account, usable] = await Promise.all([
        rest(checked.organization, 'connectionData?api-version=7.1-preview', answers.accountAnswer, signal),
        rest(checked.organization, 'projects?api-version=7.1&$top=1', answers.anyProjectAnswer, signal)
      ])
      return 'reason' in usable ? usable : account
    }
  }
}
