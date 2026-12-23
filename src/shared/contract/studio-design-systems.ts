/**
 * Vertrag für die Designsysteme des Studios (design-systems/03, D2, D3, D13,
 * D20, D22): ihr Stand im Ordner des Fensters (S8) und „Als Standard setzen“;
 * dazu Anlegen, Importieren, Duplizieren und „Am Ort verknüpfen“
 * (design-systems/06, D8, D13, D29), jedes mit den IDs, die die Oberfläche
 * einmal je Dialog erzeugt: Ein zweiter Klick bekommt `exists`.
 * Geschrieben wird nur im Hauptprozess, gegen den gelesenen Stand (S2);
 * Gründe aus geschlossenen Mengen, keine Texte.
 */
import * as v from 'valibot'
import type { Refused } from '../file-problem'
import { MAX_DESIGN_SYSTEM_NAME } from '../studio/design-system'
import { isDesignFilePath, MAX_LINK_PATH } from '../studio/design-system-files'
import {
  DESIGN_SETTINGS_REASONS,
  DESIGN_SYSTEM_REASONS,
  type DesignSystemsSnapshot
} from '../studio/design-systems-model'
import { isStudioId } from '../studio/ids'
import { STUDIO_WRITE_REASONS, type StudioWriteReason } from '../studio/model'
import { event, none, nothing, request, schemaOf } from './define'
import { filledPath, path, revision } from './values'

const designSystemId = v.pipe(
  v.string(),
  v.check((id) => isStudioId('ds', id))
)
const version = v.pipe(v.string(), v.maxLength(200))
const name = v.pipe(v.string(), v.maxLength(MAX_DESIGN_SYSTEM_NAME))
const projectPath = v.pipe(v.string(), v.maxLength(MAX_LINK_PATH))
const prototypeId = v.pipe(
  v.string(),
  v.check((id) => isStudioId('pr', id))
)
/** Der Name eines neuen Designsystems: nicht leer, ohne Zeilenumbruch. */
const newName = v.pipe(
  v.string(),
  v.trim(),
  v.minLength(1),
  v.maxLength(MAX_DESIGN_SYSTEM_NAME),
  v.check((text) => !/[\r\n]/u.test(text))
)
/** Eine `DESIGN.md` im Projekt, relativ und mit `/` (`isDesignFilePath`). */
const designFile = v.pipe(v.string(), v.check(isDesignFilePath))
/** Die IDs eines neuen Designsystems: sein Ordner `ds-<id>` und seine Datei `pr-<id>.json` (D9). */
const newIds = { id: designSystemId, record: prototypeId }

const entry = v.object({
  id: designSystemId,
  folder: path,
  name: v.optional(name),
  linkedFile: v.optional(projectPath),
  invalid: v.optional(v.picklist(DESIGN_SYSTEM_REASONS)),
  worktree: v.optional(v.pipe(v.string(), v.maxLength(255))),
  hasPreview: v.boolean(),
  guidanceHash: v.optional(version),
  designBytes: v.optional(v.pipe(v.number(), v.integer(), v.minValue(0)))
})

const snapshot = schemaOf<DesignSystemsSnapshot>()(
  v.object({
    revision,
    default: v.nullable(designSystemId),
    settingsVersion: v.nullable(version),
    settingsProblem: v.optional(v.picklist(DESIGN_SETTINGS_REASONS)),
    systems: v.array(entry),
    unset: v.array(v.object({ path: projectPath, name: v.optional(name) })),
    tokensWaiting: v.array(
      v.pipe(
        v.string(),
        v.check((id) => isStudioId('pr', id))
      )
    )
  })
)

/** Nach „Als Standard setzen“: der neue Stand von `design-systems.json`, oder warum nicht. */
export type SetDefaultResult = { ok: true; version: string } | Refused<StudioWriteReason>
const setDefaultResult = schemaOf<SetDefaultResult>()(
  v.union([v.object({ ok: v.literal(true), version }), v.object({ reason: v.picklist(STUDIO_WRITE_REASONS) })])
)

/** Nach dem Anlegen: gut, oder warum nicht (`exists`: Es gibt Ordner oder Datei schon). */
export type CreateDesignSystemResult = { ok: true } | Refused<StudioWriteReason>
const createResult = schemaOf<CreateDesignSystemResult>()(
  v.union([v.object({ ok: v.literal(true) }), v.object({ reason: v.picklist(STUDIO_WRITE_REASONS) })])
)

/**
 * Woher ein Import kommt: eine `DESIGN.md` im Projekt (die Liste „Nicht
 * eingerichtet“) oder eine Datei aus der Dateiwahl dieses Fensters.
 */
const importSource = v.union([v.object({ project: designFile }), v.object({ chosen: filledPath })])

/** Warum die Dateiwahl nichts bringt: abgebrochen, oder die Datei liest sich nicht als Text. */
const CHOOSE_FILE_REASONS = ['cancelled', 'unreadable', 'no-environment'] as const
export type ChooseFileResult =
  | { path: string; name?: string | undefined }
  | Refused<(typeof CHOOSE_FILE_REASONS)[number]>
const chooseFileResult = schemaOf<ChooseFileResult>()(
  v.union([v.object({ path, name: v.optional(name) }), v.object({ reason: v.picklist(CHOOSE_FILE_REASONS) })])
)

/** Nach Wählen, Ignorieren oder Rückgängig: der neue Stand der Datei des Prototyps, oder warum nicht. */
export type LinkWriteResult = { ok: true; version: string } | Refused<StudioWriteReason>
const linkWriteResult = schemaOf<LinkWriteResult>()(
  v.union([v.object({ ok: v.literal(true), version }), v.object({ reason: v.picklist(STUDIO_WRITE_REASONS) })])
)
/** Der Prototyp und der gelesene Stand seiner Datei: Geschrieben wird nur gegen ihn (`expect`). */
const prototypeAt = { prototype: prototypeId, version }

/** So viele verknüpfte Prototypen hängt ein Löschen höchstens um (wie das Studio Dateien je Ordner liest). */
const MAX_DELETE_PROTOTYPES = 500

/**
 * Warum Löschen nicht ging (design-systems/12, D15): die Gründe des Schreibens
 * und `is-default`, der Standard lässt sich erst nach einem anderen Standard löschen.
 */
const DELETE_DESIGN_SYSTEM_REASONS = [...STUDIO_WRITE_REASONS, 'is-default'] as const
export type DeleteDesignSystemReason = (typeof DELETE_DESIGN_SYSTEM_REASONS)[number]
/** Nach dem Löschen: gut, oder der Grund des Schritts, an dem es anhielt. */
export type DeleteDesignSystemResult = { ok: true } | Refused<DeleteDesignSystemReason>
const deleteResult = schemaOf<DeleteDesignSystemResult>()(
  v.union([v.object({ ok: v.literal(true) }), v.object({ reason: v.picklist(DELETE_DESIGN_SYSTEM_REASONS) })])
)

export const studioDesignSystems = {
  /**
   * Das Fenster zeigt die Designsysteme; der Stand kommt über `snapshot`.
   * Nicht `reads`: Das Lesen erzeugt `tokens.css` und Token-Blöcke (D10, D16).
   */
  show: request('studio-design-systems.show', { in: none, out: nothing }),
  snapshot: event('studio-design-systems.snapshot', snapshot, { role: 'state' }),
  /**
   * Setzt den Standard, nur gegen den gelesenen Stand der Datei
   * (`settingsVersion` des Stands; `null`: Es gab sie nicht). Ein fremder
   * Stand ergibt `changed` oder `exists` und bleibt.
   */
  setDefault: request('studio-design-systems.set-default', {
    in: v.object({ id: designSystemId, version: v.nullable(version) }),
    out: setDefaultResult
  }),
  /**
   * „Aus Beschreibung“ und „Aus dem Projekt ableiten“ (D8, D21), erst wenn die
   * Session läuft: der leere Ordner `ds-<id>` und die Datei des Designsystems.
   * `DESIGN.md` und `preview.html` schreibt der Agent. Gibt es die Datei schon,
   * `exists`.
   */
  create: request('studio-design-systems.create', { in: v.object({ ...newIds, name: newName }), out: createResult }),
  /** „DESIGN.md importieren“ (D8, D29): eine Kopie mit `name` im Frontmatter, ohne Session. */
  import: request('studio-design-systems.import', {
    in: v.object({ ...newIds, name: newName, source: importSource }),
    out: createResult
  }),
  /** „Duplizieren“ (D29): `DESIGN.md` und Musterseite von `from`, mit `name` im Frontmatter, ohne Session. */
  duplicate: request('studio-design-systems.duplicate', {
    in: v.object({ ...newIds, name: newName, from: designSystemId }),
    out: createResult
  }),
  /** „Am Ort verknüpfen“ (D13): nur der Verweis `link.json` auf `path` und die Datei, ohne Session. */
  link: request('studio-design-systems.link', {
    in: v.object({ ...newIds, name: newName, path: designFile }),
    out: createResult
  }),
  /**
   * „Wählen …“ an einem Prototyp (design-systems/09, D11, D28): verknüpft oder
   * wechselt ohne Hash (`designSystem`) oder löst die Verknüpfung (`null`) und
   * ersetzt danach gleich den Token-Block (D23). Ein gelöster Prototyp behält
   * seinen Block: Minimap löscht keinen Inhalt.
   */
  choose: request('studio-design-systems.choose', {
    in: v.object({ ...prototypeAt, designSystem: v.nullable(designSystemId) }),
    out: linkWriteResult
  }),
  /** „Ignorieren“ (D17): setzt den Hash auf den aktuellen des Designsystems, ohne Auftrag. */
  ignore: request('studio-design-systems.ignore', {
    in: v.object({ ...prototypeAt, designSystem: designSystemId }),
    out: linkWriteResult
  }),
  /** „Rückgängig“ nach „Ignorieren“ (D30): schreibt den Hash von vorher zurück. */
  restoreHash: request('studio-design-systems.restore-hash', {
    in: v.object({ ...prototypeAt, designSystem: designSystemId, guidanceHash: v.nullable(version) }),
    out: linkWriteResult
  }),
  /**
   * „Löschen“ (design-systems/12, D15, D28, D34): hängt erst jeden Prototyp in
   * `prototypes` auf `target` um (ohne Hash, `null`: „Keins“), dann entfernt
   * es die bekannten Dateien des Ordners und die Datei des Designsystems
   * (`record`), alles gegen den gelesenen Stand. `prototypes` muss genau die
   * verknüpften nennen, sonst `changed`. Die Session bleibt, nur ihre
   * Zuordnung fällt weg. Den Standard nie (`is-default`).
   */
  delete: request('studio-design-systems.delete', {
    in: v.object({
      id: designSystemId,
      record: v.nullable(v.object(prototypeAt)),
      target: v.nullable(designSystemId),
      prototypes: v.pipe(v.array(v.object(prototypeAt)), v.maxLength(MAX_DELETE_PROTOTYPES))
    }),
    out: deleteResult
  }),
  /** „Andere Datei …“: die Dateiwahl des Systems; der Pfad und der Name aus dem Frontmatter. */
  chooseFile: request('studio-design-systems.choose-file', { in: none, out: chooseFileResult })
}
