/**
 * Organisation, Projekt und Repository aus der Adresse von `origin` (azure-devops/02). Nur die Adressen von Azure Repos
 * zählen, der Host muss genau passen, und Zugangsdaten in der Adresse gehen verloren. Das Ergebnis ist ein Vorschlag;
 * es verbindet nichts.
 */
import * as v from 'valibot'
import { checkedConnection, organizationUrl, type AzureConnection } from './connection'

/** Der Name geht als Argument an `az`: kein `@` am Anfang, kein Trenner und nichts Unsichtbares. */
const repositorySchema = v.pipe(
  v.string(),
  v.maxLength(64),
  v.regex(/^[^/\\:*?"<>|#{}[\]\p{C}\p{Zl}\p{Zp}]+$/u),
  v.regex(/^[^@\s]/),
  // Als Teil einer Adresse stünden `.` und `..` für einen anderen Pfad.
  v.regex(/[^.]/),
  v.regex(/\S$/)
)

export const isRepository = (name: string): boolean => v.is(repositorySchema, name)

export interface AzureOrigin extends AzureConnection {
  repository: string
}

function decoded(path: string): string[] | undefined {
  try {
    return path
      .replace(/^\//, '')
      .replace(/\/$/, '')
      .split('/')
      .map((part) => decodeURIComponent(part))
  } catch {
    return undefined
  }
}

function checked(organization: string, project: string, repository: string): AzureOrigin | undefined {
  const connection = checkedConnection({ organization, project })
  return connection && isRepository(repository) ? { ...connection, repository } : undefined
}

/** `{projekt}/_git/{repo}` oder die Kurzform `_git/{repo}`: Dann heißt das Projekt wie das Repository. */
function webPath(organization: string, parts: readonly string[]): AzureOrigin | undefined {
  const rest = parts[0]?.toLowerCase() === 'defaultcollection' ? parts.slice(1) : parts
  const [project, marker, repository] = rest[0] === '_git' ? [rest[1], ...rest] : rest
  if (rest.length > 3 || marker !== '_git' || !project || !repository) return undefined
  if (rest[0] === '_git' ? rest.length !== 2 : rest.length !== 3) return undefined
  return checked(organization, project, repository)
}

function httpsOrigin(url: string): AzureOrigin | undefined {
  const match = /^https:\/\/(?:[^/@]*@)?([^/@:]+)(\/[^?#]*)$/i.exec(url)
  const parts = match?.[2] ? decoded(match[2]) : undefined
  const host = match?.[1]?.toLowerCase()
  if (!parts || !host) return undefined
  if (host === 'dev.azure.com') return webPath(parts[0] ?? '', parts.slice(1))
  const legacy = /^([^.]+)\.visualstudio\.com$/.exec(host)
  return legacy?.[1] ? webPath(legacy[1], parts) : undefined
}

function sshOrigin(url: string): AzureOrigin | undefined {
  const match =
    /^(?:ssh:\/\/)?[^/@:]+@(?:ssh\.dev\.azure\.com|vs-ssh\.visualstudio\.com)(?::22\/|:|\/)v3\/([^?#]+)$/i.exec(url)
  const parts = match?.[1] ? decoded(match[1]) : undefined
  if (parts?.length !== 3) return undefined
  const [organization = '', project = '', repository = ''] = parts
  return checked(organization, project, repository)
}

export function azureOrigin(url: string | undefined): AzureOrigin | undefined {
  return url ? (httpsOrigin(url) ?? sshOrigin(url)) : undefined
}

/** So heißt ein Repository von Azure DevOps bei Pull Requests: `organisation/projekt/repository`. */
export const azureRepository = ({ organization, project, repository }: AzureOrigin): string =>
  [organization, project, repository].join('/')

/** Die Umkehrung von `azureRepository`, mit geprüften Namen; `undefined`, wenn einer die Regeln verletzt. */
export function azureOriginOf(name: string): AzureOrigin | undefined {
  const parts = name.split('/')
  const [organization = '', project = '', repository = ''] = parts
  return parts.length === 3 ? checked(organization, project, repository) : undefined
}

/** Die Seite eines Pull Requests, nur aus geprüften Namen. */
export const azurePullRequestUrl = ({ organization, project, repository }: AzureOrigin, number: number): string =>
  [
    organizationUrl(organization),
    ...[project, '_git', repository, 'pullrequest', String(number)].map(encodeURIComponent)
  ].join('/')
