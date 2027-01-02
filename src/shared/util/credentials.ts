/**
 * Zugangsdaten in freiem Text, ein Satz Muster für drei Zwecke. `hasCredentials` erkennt sie, damit ein Aufrufer
 * verweigert. `maskCredentials` ersetzt sie in Diagnosen durch `***` (always-on-agents/29), `maskText`
 * (`mask-secrets.ts`) vor der Anzeige von Chats und Diffs durch `•••`. Zuweisungen wie `API_KEY=…`, Felder wie
 * `"password": "…"`, die Schlüssel von AWS, Slack und Google und JWT kennen nur die Masken: Sonst verweigerten
 * Aufrufer von `hasCredentials` mehr als bisher.
 */
const authorization = String.raw`\b(?:Bearer|Basic)\s+\S+`
const keyBegin = '-----BEGIN [\\w ]*PRIVATE KEY-----'
const keyEnd = '-----END [\\w ]*PRIVATE KEY-----'
const urlLogin = String.raw`:\/\/[^/\s:]+:[^/\s]+@`
/** Bekannte Tokens nach ihrem Anfang; die Masken nehmen schon kürzere, etwa abgeschnittene, als die Erkennung. */
const knownToken = (openai: number, github: number) =>
  String.raw`\b(?:sk-[\w-]{${openai},}|(?:gh[pousr]|github_pat)_\w{${github},})`

/**
 * Schlüssel mit festem Anfang, Groß und Klein zählt: AWS, Slack, Google. Auch die Prüfung vor dem Markdown-Export
 * nutzt sie (`work-contexts/sensitive-text.ts`). `hasCredentials` kennt sie nicht, sonst verweigerten seine Aufrufer mehr.
 */
export const PROVIDER_KEYS = [
  String.raw`\b(?:AKIA|ASIA)[0-9A-Z]{16}\b`,
  String.raw`\bxox[abposr]-[A-Za-z0-9-]{10,}`,
  String.raw`\bAIza[0-9A-Za-z_-]{35}`
] as const
/**
 * Ein JWT, auch ohne oder mit abgeschnittener Signatur; der Export verlangt dort eine ganze. Der Kopf hat eine Grenze,
 * sonst liefe das Muster auf langen Ausgaben quadratisch.
 */
const jwt = String.raw`\beyJ[\w-]{10,1000}\.eyJ[\w-]{10,}(?:\.[\w-]*)?`

const credentials = new RegExp([authorization, keyBegin, urlLogin, knownToken(16, 20)].join('|'), 'i')

export function hasCredentials(text: string): boolean {
  return credentials.test(text)
}

/**
 * Ein privater Schlüssel als Ganzes. Ohne Ende reicht er bis zum Schluss des Textes; fehlt der Anfang (die Ausgabe
 * wurde im Schlüssel abgeschnitten), zählt der Text davor, solange er wie ein Schlüssel aussieht.
 */
const keyBlocks = new RegExp(`${keyBegin}(?:[\\s\\S]*?${keyEnd}|[\\s\\S]*)|^[A-Za-z0-9+/=\\s]*${keyEnd}`, 'gi')
const authorizations = new RegExp(authorization, 'gi')
/**
 * Wie `urlLogin`, dazu Passwörter mit `/`. Ein Port mit Pfad oder Abfrage dahinter ist kein Passwort
 * (`localhost:3000?email=a@b.de`). Die Länge hat eine Grenze, sonst liefe das Muster quadratisch.
 */
const urlLogins =
  /:\/\/(?![^/\s:]+:\d{1,5}(?:\/|[?#][\w.-]*[=/]))(?:[^/\s:]+:[^/\s]+|[^/\s:@["']+:[^/\s@"'<>][^\s@"'<>]{0,200})@/gi
/** `Authorization: token …`, wie GitHub es nimmt. */
const tokenHeaders = /(\bauthorization(?:\\?["'])?[ \t]*:[ \t]*(?:\\?["'])?token[ \t]+)([^\s"'\\]+)/gi
const knownTokens = new RegExp(knownToken(10, 10), 'gi')
const providerKeys = new RegExp([...PROVIDER_KEYS, jwt].join('|'), 'g')

/** Lesbare Wörter hinter `sk-`, etwa im Namen einer Datei (`sk-learn-pipeline-einbauen`); so sieht kein Schlüssel aus. */
const slug = /^sk(?:[-_](?:[a-z]{1,15}|\d{1,4})){2,}$/

/**
 * `NAME=Wert`, der Name endet auf KEY, TOKEN, SECRET, PASSWORD oder PASSWD; keine Vergleiche (`==`), keine Pfeile
 * (`=>`) und nicht die Meldung „Unexpected token =“. Der Wert steht in Anführungszeichen, auch ohne schließendes bis
 * zum Zeilenende, oder reicht bis zum Leerraum; ein Anführungszeichen vor einem Trenner gehört zum Text darum
 * (`"API_KEY=abc",`). Den Namen davor sucht das Muster nicht, sonst liefe es auf langen Wörtern quadratisch.
 */
const assignments =
  /((?:KEY|(?<!unexpected )TOKEN|SECRET|PASSWORD|PASSWD)["']?[ \t]*=(?![=>])[ \t]*)(?:(")(?:\\.|[^"\\\r\n])+|(')[^'\r\n]+|[^\s"'](?:[^\s"']|["'](?![\s,;:)\]}]|$))*)/gi

/**
 * `name: Wert` in JSON, YAML und Kopfzeilen, nur mit eindeutigem Namen. `Bearer` und `Basic` hat das eigene Muster
 * schon ersetzt, `Authorization: token` auch; `::` ist Code. In einem JSON-Text innerhalb von JSON steht `\"` statt `"`.
 */
const fields =
  /((?:api[-_]?key|private[-_]?key|token|password|secret|authorization)(\\?["'])?[ \t]*:[ \t]*)(?:(\\")(?:\\\\(?:\\.)?|\\[^"\\\r\n]|[^"\\\r\n])+|(")((?:\\.|[^"\\\r\n])+)|(')([^'\r\n]+)|((?!:|(?:Bearer|Basic|token)\s)[^\s"',;]+))/gi

/** Ein Wort oder nur Zeichen, kein Base64 mit Name und Passwort: „basic usage“. */
const plainBasic = /^(?:[A-Za-z]?[a-z]*[.,;:!?)]*|\W+)$/
/** Was in einem Satz hinter „bearer“ steht: „invalid bearer token provided“. Andere Wörter könnten das Token sein. */
const plainBearer = /^(?:tokens?|auth|authentication|authorization|scheme)["'.,;:!?)\]}]*$/i

/** Ob hinter `Bearer` oder `Basic` ein gewöhnliches Wort steht. */
function plainScheme(scheme: string, value: string): boolean {
  if (/^(?:[Bb]asic|BASIC)\s/.test(scheme)) return plainBasic.test(value)
  return /^bearer/i.test(scheme) && plainBearer.test(value)
}

/** Kein Geheimnis ist ein Wert ohne Anführungszeichen, der leer oder ein Schalter ist, in JSON (`quoted`) auch eine Zahl. */
function plainLiteral(value: string, quoted: boolean): boolean {
  return /^(?:null|true|false)[}\])]*$/.test(value) || (quoted && /^-?\d+(?:\.\d+)?[}\])]*$/.test(value))
}

/** Ob ein Wert ohne eindeutige Umgebung geheim aussieht: Buchstaben und Ziffern, kein Ort in einer Datei. */
function looksSecret(value: string): boolean {
  return value.length >= 6 && /\d/.test(value) && /[a-z]/i.test(value) && !/:|\.[a-z]{1,4}$/i.test(value)
}

interface Masking {
  /** Was statt der Zugangsdaten steht. */
  sign: string
  /** Ob `… KEY=Wert` mit diesem Text vor dem Wort KEY ein Geheimnis ist; TOKEN, SECRET und PASSWORD sind es immer. */
  secretKey: (before: string) => boolean
  /** Ob der Wert eines Felds ohne Anführungszeichen um den Namen geheim ist; mit ihnen (JSON) ist er es immer. */
  secretField: (value: string) => boolean
}

/** Ersetzt nur den geheimen Teil; Namen und der übrige Text bleiben. Ein zweites Mal ändert nichts. */
export function masked(text: string, { sign, secretKey, secretField }: Masking): string {
  return text
    .replace(keyBlocks, sign)
    .replace(authorizations, (found: string) => {
      // Das Wort davor und ein Anführungszeichen dahinter bleiben stehen.
      const scheme = /^\w+\s+/.exec(found)?.[0] ?? ''
      if (plainScheme(scheme, found.slice(scheme.length))) return found
      return scheme + sign + (/["'][,;)}\]]{0,2}$/.exec(found)?.[0] ?? '')
    })
    .replace(tokenHeaders, (found, name: string, value: string) => (plainBasic.test(value) ? found : name + sign))
    .replace(urlLogins, `://${sign}@`)
    .replace(knownTokens, (found) => (slug.test(found) ? found : sign))
    .replace(providerKeys, sign)
    .replace(assignments, (found, name: string, double = '', single = '', at: number, all: string) => {
      if (/^key/i.test(name) && !secretKey(all.slice(Math.max(0, at - 16), at))) return found
      return `${name}${double}${single}${sign}`
    })
    .replace(fields, (found, name: string, ...rest: (string | undefined)[]) => {
      const [quoted, escaped, double, inDouble, single, inSingle, plain] = rest
      if (plain && plainLiteral(plain, !!quoted)) return found
      if (!quoted && !escaped && !secretField(inDouble ?? inSingle ?? plain ?? '')) return found
      return `${name}${escaped ?? double ?? single ?? ''}${sign}`
    })
}

/** Für Diagnosen: Sie sollen lesbar bleiben, `token: expected` ist hier meist eine Meldung und kein Geheimnis. */
export function maskCredentials(text: string): string {
  return masked(text, { sign: '***', secretKey: () => true, secretField: looksSecret })
}
