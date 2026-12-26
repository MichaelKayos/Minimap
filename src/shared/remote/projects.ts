/** Der Projektumschalter des Handys (remote-control/83): die Projekte des Rechners, offen oder zuletzt geöffnet, ohne Pfade. */
import * as v from 'valibot'

const uuid = v.pipe(v.string(), v.uuid())

/** `closed`: Es hat kein Fenster. Diese nennt der Rechner nur Geräten, die Sessions starten dürfen. */
export const remoteKnownProjects = v.array(
  v.object({ id: v.string(), name: v.string(), closed: v.optional(v.literal(true)) })
)
export type RemoteKnownProject = v.InferOutput<typeof remoteKnownProjects>[number]

/** Öffnet das Projekt am Rechner, wie ein Klick auf seine Karte der Startseite. */
export const remoteProjectOpen = v.strictObject({ request: uuid, project: uuid })
export type RemoteProjectOpen = v.InferOutput<typeof remoteProjectOpen>

/** Ohne Grund ist es offen. `missing`: Den Ordner gibt es nicht mehr. */
export const remoteProjectOpened = v.object({ reason: v.optional(v.picklist(['missing', 'failed'])) })
export type RemoteProjectOpened = v.InferOutput<typeof remoteProjectOpened>
