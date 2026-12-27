/**
 * Aus dem Fehlertext von `az` ein Grund (azure-devops/02). Der Text selbst verlässt den Adapter nie: Er kann Adressen,
 * Konten und Antworten des Dienstes enthalten. Der Dienst trennt „gibt es nicht“ und „kein Recht“ nicht.
 */
import type { AzureReason } from '../../../shared/azure-devops/reasons'
import type { AzureRejection } from '../../ports/azure-pull-request-writes'

/** Die Codes des Dienstes und der Status 403 und 404 ohne Anmeldefrage. */
const NOT_FOUND = /\b(?:TF200016|TF401180|TF401232|VS800075)\b|returned a 40[34] status code/i

/** Die festen Texte des Clients: keine Anmeldung, abgelaufenes Token, 401. */
const SIGNED_OUT =
  /need to run the login command|\baz (?:devops )?login\b|requires user authentication|returned a 401 status code|\b(?:TF400813|AADSTS\d+)\b/i

const EXTENSION = /'(?:devops|repos|pipelines)' is misspelled or not recognized|requires the extension azure-devops/i

export function refusalOf(stderr: string): AzureReason {
  if (NOT_FOUND.test(stderr)) return 'not-found-or-denied'
  if (SIGNED_OUT.test(stderr)) return 'signed-out'
  return EXTENSION.test(stderr) ? 'extension-missing' : 'unavailable'
}

/** So nennt `az rest` eine Antwort des Dienstes mit Fehlerstatus: `ERROR: <Text des Status>(<Body>)`, ohne Body nur der Text. */
const HTTP = /^\s*ERROR: ([A-Z][A-Za-z' -]*)(\(|\r?\n|$)/
/** 4xx: abgelehnt, also nichts geschrieben. `Request Timeout` fehlt mit Absicht. */
const REFUSED: Readonly<Record<string, AzureReason>> = {
  'Bad Request': 'unavailable',
  Unauthorized: 'signed-out',
  Forbidden: 'not-found-or-denied',
  'Not Found': 'not-found-or-denied',
  'Method Not Allowed': 'unavailable',
  Conflict: 'unavailable',
  'Precondition Failed': 'unavailable',
  'Request Entity Too Large': 'unavailable',
  'Unsupported Media Type': 'unavailable',
  'Unprocessable Entity': 'unavailable',
  'Too Many Requests': 'unavailable'
}
/** Einen unbekannten Thread meldet der Dienst mit Status 500. */
const THREAD_MISSING = /"typeKey"\s*:\s*"CommentThreadNotFoundException"/

/** Ablehnungen beim Anlegen und Abschließen, am Dienst gesehen (azure-devops/11); ein Entwurf kommt mit Status 500. */
const REJECTED: Readonly<Record<string, AzureRejection>> = {
  GitPullRequestExistsException: 'exists',
  GitPullRequestStaleException: 'stale',
  GitPullRequestDraftCannotCompleteException: 'blocked',
  GitPullRequestUpdateRejectedByPolicyException: 'blocked'
}

/** Was der Dienst beim Namen ablehnt, gleich mit welchem Status; `undefined` bei jeder anderen Antwort. */
export function rejectionOf(stderr: string): AzureRejection | undefined {
  if (HTTP.exec(stderr)?.[2] !== '(') return undefined
  const typeKey = /"typeKey"\s*:\s*"(\w+)"/.exec(stderr)?.[1] ?? ''
  return Object.hasOwn(REJECTED, typeKey) ? REJECTED[typeKey] : undefined
}

/** Aus dem Fehlertext eines schreibenden `az rest`: nur, was sicher nichts geschrieben hat, ist ein anderer Grund. */
export function writeRefusalOf(stderr: string): AzureReason | 'maybe-written' {
  const [, status = '', end] = HTTP.exec(stderr) ?? []
  if (Object.hasOwn(REFUSED, status)) return REFUSED[status]!
  // Ohne Status kam keine Antwort; nur eine fehlende Anmeldung fällt sicher vor dem Senden auf.
  if (end !== '(') return SIGNED_OUT.test(stderr) ? 'signed-out' : 'maybe-written'
  return status === 'Internal Server Error' && THREAD_MISSING.test(stderr) ? 'not-found-or-denied' : 'maybe-written'
}
