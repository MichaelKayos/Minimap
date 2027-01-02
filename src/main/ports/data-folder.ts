/**
 * Port „Datenordner“ (agenten-zugriff/65, E278): die eine Frage, ob ein Pfad in Minimaps Datenordner liegt und für den
 * Aufrufer zu ist. Im Datenordner (`userData`) stehen auch Schlüssel und Tokens; nur der Besitzer erreicht ihn. Die
 * Antwort gibt `src/main/data-folder/`; der Zusammenbau hängt sie an die Ports für Dateien (`dataFolder`).
 *
 * Wer Dateien einem anderen als dem Besitzer gibt, liest und schreibt über `agentView(files)`: derselbe Port, für den
 * ein gesperrter Pfad außerhalb des Ordners liegt (`outside`). Das gilt auch, wenn Minimap einem Agenten von sich aus
 * etwas in Worktree, Auftrag oder Systemprompt legt: Dann zählt der Empfänger, nicht wer geklickt hat.
 *
 * Dieselbe Stelle sagt, welche Dateien Zugangsdaten enthalten (agenten-zugriff/73, E331). Anders als beim Datenordner darf
 * jeder wissen, dass es sie gibt; nur ihr Inhalt bleibt dem Besitzer. Der Grund heißt darum `credential-file`.
 */
import type { Caller } from '../../shared/agent-api/caller'
import type { AbsolutePath } from '../../shared/brands'
import type { EnvironmentFiles } from './environment-files'
import type { CREDENTIAL_FILE } from '../../shared/credential-files'

/**
 * Wer fragt. `owner` (aus `Caller`): das Fenster am Tor. Minimaps eigene Dienste und der Fenster-Teil vertrauter
 * Erweiterungen fragen nicht, sie nehmen die Ports, wie sie sind. `recipient`:
 * ein Agent, der etwas bekommt, ohne ein Werkzeug zu rufen, oder über ein Ordnerwerkzeug fragt. `extension`: der
 * Haupt-Teil einer Erweiterung. `extension-tools`: der Werkzeugsatz „extensions“; `folder` ist der Ordner der einen
 * Erweiterung, die er baut, und nur der liegt für ihn offen.
 */
export type PathCaller =
  | { readonly kind: 'recipient' | 'extension' | Caller['kind'] }
  | { readonly kind: 'extension-tools'; readonly folder: string }

/** Der Aufrufer, wenn ein Agent etwas ohne Werkzeugaufruf bekommt. */
export const RECIPIENT: PathCaller = { kind: 'recipient' }

/** Der Aufrufer, wenn der Haupt-Teil einer Nutzer-Erweiterung fragt. */
export const MAIN_PART: PathCaller = { kind: 'extension' }

export interface ClosedOptions {
  /** Ohne einem Verweis am Ende zu folgen: Es zählt, wo der Verweis selbst liegt. */
  follow?: boolean
  /** Auch zu, wenn der Datenordner darunter liegt: für Handlungen an einem ganzen Ordner (Löschen, Kopieren). */
  tree?: boolean
}

/** Ab welchen Ordnern ein Pfadmuster der Liste zählt (E360): die Umgebung, ihr Worktree, der Ordner einer Session. */
interface CredentialOptions extends ClosedOptions {
  /** Voll; ohne einen zählt das Muster überall im Pfad, denn dann steht nicht fest, wo das Projekt beginnt. */
  projects?: readonly string[]
}

/** Die Frage eines Ports für Dateien. `content`: Der Inhalt der Datei geht heraus oder ändert sich, nicht nur ihr Name. */
interface AccessOptions extends CredentialOptions {
  content?: boolean
}

/** Ob etwas zu ist; `credential-file`: Den Namen darf der Aufrufer kennen, den Inhalt nicht. */
export type Closed = boolean | typeof CREDENTIAL_FILE

/** Welche Dateien Zugangsdaten enthalten, wie die Liste es jetzt sagt. */
export type CredentialNames = (path: string) => boolean

/** Die Antwort zu einer Datei eines Ordners, nach ihrem Namen. */
export type FileCheck = (name: string) => boolean | Promise<boolean>

/** Woran Pfade ohne Nachsehen gemessen werden. */
export interface NamesFrom {
  /** Der volle Ordner, ab dem die Pfade zählen. */
  folder: string
  projects: readonly string[]
}

export interface DataFolder {
  /** Die Sicht für allgemeine Dateioperationen. Git-Metadaten bleiben dabei geschlossen (E330). */
  explorer?: DataFolder
  /** Prüft Treffer fremder Prozesse noch einmal mit der geschützten Sicht des Aufrufers. */
  confirmedFinds<T extends { path: string; text?: string }>(
    files: Pick<EnvironmentFiles, 'list' | 'readBytes'>,
    folder: AbsolutePath,
    finds: readonly T[],
    signal?: AbortSignal
  ): Promise<T[]>
  /**
   * Ist `path` (voller Pfad) für `caller` zu? Es zählt das aufgelöste Ziel; gibt es das noch nicht, sein tiefster
   * vorhandener Ordner. Lässt sich nicht feststellen, wohin der Pfad führt, ist er zu. Wirft nie.
   */
  closed(path: string, caller: PathCaller, options?: ClosedOptions): Promise<boolean>
  /**
   * Enthält die Datei `path` (voller Pfad) Zugangsdaten, die `caller` nicht bekommt (agenten-zugriff/73, E331)? Es zählt
   * ihr Name nach der Liste des Nutzers und ihr Pfad ab `projects`, wie genannt und am aufgelösten Ziel. Wer Inhalt
   * herausgibt, fragt das neben `closed`; der Name der Datei darf heraus. `tree`: auch, wenn sie als Ordner etwas aus
   * einem Pfad der Liste enthält. Wirft nie.
   */
  credentials(path: string, caller: PathCaller, options?: CredentialOptions): Promise<boolean>
  /**
   * `credentials` für die gewöhnlichen Dateien, die eine Auflistung in `folder` nennt: Was am Ordner hängt, sieht es
   * einmal nach, je Datei vergleicht es nur noch (agenten-zugriff/78). `follow: false`: Der Ordner ist schon aufgelöst.
   */
  credentialsIn(folder: string, caller: PathCaller, options?: CredentialOptions): Promise<FileCheck>
  /**
   * Dasselbe allein nach dem Pfad, für viele Dateien und frühere Stände: einmal je Liste geholt, dann ohne Warten. Die
   * Pfade kommen aus Git oder zählen danach noch einzeln: Einen Worktree zwischen `folder` und der Datei sieht es nicht.
   */
  credentialNames(caller: PathCaller, from?: NamesFrom): CredentialNames
  /** Dasselbe Objekt, solange die Liste der Zugangsdaten dieselbe ist: Wer Inhalt behält, verwirft ihn bei einem anderen. */
  credentialsNow(): object
  /**
   * Dasselbe für einen Pfad im Repository, auch für einen früheren Stand und eine gelöschte Datei: Es zählt sein Ort im
   * Hauptordner, gleich in welchem Worktree er gelesen wird.
   */
  closedInRepository(mainFolder: string, path: string, caller: PathCaller): Promise<boolean>
  /**
   * `closedInRepository` für viele Dateien eines Ordners, einmal je Ordner gefragt: `folder` ab dem Hauptordner, dann
   * jeder Name darin. Ein Versprechen gibt nur ein Name, zu dem es einen eigenen Blick braucht, etwa ein Verweis.
   */
  closedInRepositoryFolder(
    mainFolder: string,
    folder: string,
    caller: PathCaller
  ): Promise<(name: string) => boolean | Promise<boolean>>
  /**
   * Die Antwort für alle Funde einer Suche unter `root`, die Verweisen nicht folgt: relativ zu `root`, mit `/`, die
   * Namen wie auf der Platte (unter Linux sind NFC und NFD zwei Namen). Für eine Suche, die ihre Funde ohne
   * Warten meldet.
   */
  closedUnder(root: string, caller: PathCaller): Promise<(entry: string) => boolean>
  /**
   * Ob ein freier Text den gesperrten Ordner nennt, auch mit Leerzeichen im Pfad: als vollen Pfad oder ab einem Ordner
   * aus `roots`. Einen Verweis mit anderem Namen erkennt nur die Frage nach dem einzelnen Pfad.
   */
  namedIn(roots: readonly string[], caller: PathCaller): Promise<(text: string) => boolean>
  /** Gehört `path` zu den persönlichen Whiteboards, samt Sicherungen? Gilt für jeden, auch den Besitzer. */
  personalWhiteboard(path: string): Promise<boolean>
  /** Der Port `files`, wie `caller` ihn sieht. */
  view<F extends object>(files: F, caller: PathCaller): F
}

/** Die Frage der Regel für einen festen Aufrufer, wie ein Port für Dateien sie stellt. */
export interface ClosedAt {
  (path: string, options?: AccessOptions): Promise<Closed>
  /** Ob der Inhalt zu ist, für die gewöhnlichen Dateien eines Ordners (`credentialsIn`). Ohne fragt der Port je Datei. */
  filesIn?: ((folder: string, options?: CredentialOptions) => Promise<FileCheck>) | undefined
}

/** `ClosedAt` aus der Regel: der Datenordner immer, die Liste der Zugangsdaten nur, wo Inhalt herausgeht. */
export function closedAt(
  rule: Pick<DataFolder, 'closed' | 'credentials'> & Partial<Pick<DataFolder, 'credentialsIn'>>,
  caller: PathCaller
): ClosedAt {
  const closed: ClosedAt = async (path, { content = false, ...options } = {}) => {
    if (await rule.closed(path, caller, options)) return true
    return content && (await rule.credentials(path, caller, options)) ? 'credential-file' : false
  }
  if (rule.credentialsIn)
    // Eine gewöhnliche Datei liegt im Datenordner, wenn ihr Ordner es tut.
    closed.filesIn = async (folder, options) =>
      (await rule.closed(folder, caller, options)) ? () => true : rule.credentialsIn!(folder, caller, options)
  return closed
}

/** Ein Port für Dateien, der seinen Datenordner kennt. Nur Attrappen und einzelne Adapter kommen ohne. */
export interface KnowsDataFolder {
  dataFolder?: DataFolder | undefined
  /**
   * Derselbe Port für jemanden, dem nicht jeder Ort offen steht (M2-68): Er löst einmal auf, fragt `closed` nach genau
   * diesem wirklichen Ziel und handelt genau dort. Was zu ist, ist `outside`. Aufrufer nehmen `agentView`. Wie weit
   * das je System trägt, steht am Adapter (`adapters/node-files/door.ts`). Trägt der Port schon eine Regel, gelten beide,
   * und `projects` sind weitere Projekte, ab denen die erste misst (`bothClosed`).
   */
  guarded?(closed: ClosedAt, projects?: readonly string[]): object
}

/**
 * Zwei Regeln hintereinander: Zu ist, was eine sperrt, und der Grund der ersten geht vor. Die erste misst dazu ab
 * `projects`, in derselben Frage: Eine Ausnahme als Pfad gilt ab jedem Projekt, zwei Antworten mit ODER sperrten sie.
 */
export function bothClosed(first: ClosedAt | undefined, second: ClosedAt, projects: readonly string[] = []): ClosedAt {
  const more = <Options extends CredentialOptions>(options: Options): Options => ({
    ...options,
    projects: [...(options.projects ?? []), ...projects]
  })
  const closed: ClosedAt = async (path, options = {}) => (await first?.(path, more(options))) || second(path, options)
  if (second.filesIn && (!first || first.filesIn))
    closed.filesIn = async (folder, options = {}) => {
      const [one, other] = await Promise.all([
        first?.filesIn?.(folder, more(options)),
        second.filesIn?.(folder, options)
      ])
      return async (name) => (await one?.(name)) === true || (await other?.(name)) === true
    }
  return closed
}

/**
 * Ein Ausschnitt des Ports (`Pick`, `CoreFields`), der die Regel mitnimmt, muss auch `guarded` mitnehmen: Allein fragte
 * sie nur, ohne dass der Port sie anwenden kann. Fehlt es, lehnt schon der Typ ab.
 */
type Guards<F> = 'dataFolder' extends keyof F ? ('guarded' extends keyof F ? unknown : { guarded: never }) : unknown

/** `files`, wie ein anderer als der Besitzer sie sieht: Der Datenordner liegt außerhalb. */
export const agentView = <F extends KnowsDataFolder>(files: F & Guards<F>, caller: PathCaller = RECIPIENT): F =>
  files.dataFolder?.view<F>(files, caller) ?? files

/** Wie `agentView`, für Dateien des Projekts einschließlich der Listen und Verweise (E330). */
export function projectFileView<F extends KnowsDataFolder>(files: F & Guards<F>, caller: PathCaller): F {
  const rule = files.dataFolder?.explorer
  return rule ? rule.view<F>({ ...files, dataFolder: rule }, caller) : agentView<F>(files, caller)
}
