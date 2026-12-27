/**
 * Die Verbindung eines Ordners zu einem Projekt in Azure DevOps (azure-devops/02, ADR 0057): der Name der Organisation
 * und das Projekt. Beide kommen vom Nutzer, aus `connection.json` oder aus `origin` und gehen erst nach diesen Schemas
 * an die `az` CLI. Die Adresse steht nie in der Datei; sie entsteht nur hier aus dem geprüften Namen.
 */
import * as v from 'valibot'
import { childEntry, ROOT_ENTRY } from '../brands'

/** Nur Buchstaben, Ziffern und Bindestrich, mit Buchstabe oder Ziffer an beiden Enden: nie Adresse, Host oder Option. */
const organizationSchema = v.pipe(v.string(), v.maxLength(50), v.regex(/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i))

/**
 * Die Namensregeln von Azure DevOps. `@` ist überall verboten: `az` ersetzt einen Wert, der damit beginnt, durch den
 * Inhalt der genannten Datei.
 */
const projectSchema = v.pipe(
  v.string(),
  v.minLength(1),
  v.maxLength(64),
  v.regex(/^[^/:\\~&%;@'"?<>|#$*}{,+=[\]\p{C}\p{Zl}\p{Zp}]+$/u),
  v.regex(/^[^_.\s]/u),
  v.regex(/[^.\s]$/u)
)

export const azureConnectionSchema = v.object({ organization: organizationSchema, project: projectSchema })
export type AzureConnection = v.InferOutput<typeof azureConnectionSchema>

const fileSchema = v.object({ version: v.literal(1), ...azureConnectionSchema.entries })

export const isOrganization = (name: string): boolean => v.is(organizationSchema, name)
export const isProject = (name: string): boolean => v.is(projectSchema, name)

/** Die geprüfte Verbindung aus fremden Werten; `undefined`, wenn einer die Regeln verletzt. */
export function checkedConnection(value: unknown): AzureConnection | undefined {
  const checked = v.safeParse(azureConnectionSchema, value)
  return checked.success ? checked.output : undefined
}

/** Die Verbindung aus dem Text von `connection.json`; eine ungültige Datei ist keine Verbindung. */
export function readConnection(text: string): AzureConnection | undefined {
  try {
    const file = v.safeParse(fileSchema, JSON.parse(text.replace(/^\uFEFF/, '')))
    return file.success ? checkedConnection(file.output) : undefined
  } catch {
    return undefined
  }
}

/** Wo alles von Azure DevOps im Ordner liegt: die Datei der Verbindung und daneben das abgerufene Backlog. */
export const AZURE_FOLDER = childEntry(ROOT_ENTRY, '.minimap', 'azure-devops')
export const CONNECTION_PATH = childEntry(AZURE_FOLDER, 'connection.json')
export const BACKLOG_FOLDER = childEntry(AZURE_FOLDER, 'backlog')
/** Der Ordner des Backlogs zum Anzeigen und als Anfang seiner Dateien. */
export const BACKLOG_PATH = `${BACKLOG_FOLDER}/`

/** Der Text von `connection.json`. */
export const connectionText = ({ organization, project }: AzureConnection): string =>
  `${JSON.stringify({ version: 1, organization, project }, null, 2)}\n`

/** Dieselbe Verbindung hat denselben Schlüssel: Azure DevOps unterscheidet Groß- und Kleinschreibung nicht. */
export const connectionKey = ({ organization, project }: AzureConnection): string =>
  `${organization}/${project}`.toLowerCase()

export const sameConnection = (one: AzureConnection, other: AzureConnection | undefined): boolean =>
  other !== undefined && connectionKey(one) === connectionKey(other)

/** Die einzige Stelle, an der die Adresse einer Organisation entsteht. */
export const organizationUrl = (organization: string): string => `https://dev.azure.com/${organization}`
