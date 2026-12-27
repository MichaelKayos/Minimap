/**
 * Der Anspruch eines Rechners auf einen Pull Request (workflows/85, ADR 0052), wie ihn die Oberfläche sieht. Er steht als
 * Markierung auf GitHub; welches Format sie hat, weiß nur der Adapter (`src/main/adapters/github-cli/claims.ts`).
 */
import * as v from 'valibot'
import { commitHash } from './git/checkout-ids'
import { PR_WATCH_REASONS } from './pull-request-watch'

/** Warum sich ein Anspruch weder lesen noch setzen lässt; `forbidden`: kein Schreibrecht im Repository. */
export const CLAIM_REASONS = [...PR_WATCH_REASONS, 'forbidden'] as const
export type ClaimReason = (typeof CLAIM_REASONS)[number]

const pullNumber = v.pipe(v.number(), v.safeInteger(), v.minValue(1))

export const pullClaimSchema = v.object({
  number: pullNumber,
  /** Das Objekt hinter der Markierung: Ein neuer Anspruch hat ein anderes. */
  tag: commitHash,
  /** Die Bezeichnung des Rechners beim Setzen; `null`, wenn sich die Markierung nicht lesen lässt. */
  machine: v.nullable(v.string()),
  /** Seit wann, in Millisekunden seit 1970. */
  since: v.nullable(v.number()),
  /** Von diesem Rechner, erkannt an seiner Kennung. */
  own: v.boolean()
})
export type PullClaim = v.InferOutput<typeof pullClaimSchema>

/** `owner/name`; GitHub erlaubt 39 und 100 Zeichen. */
const repositoryName = v.pipe(v.string(), v.maxLength(200), v.regex(/^[\w.-]+\/[\w.-]+$/))

/** Ein Pull Request auf GitHub; das Repository muss das der Umgebung sein. */
export const claimTarget = v.object({ repository: repositoryName, number: pullNumber })
export type ClaimTarget = v.InferOutput<typeof claimTarget>

/** Gibt genau den gezeigten Anspruch frei. */
export const claimRelease = v.object({ ...claimTarget.entries, tag: commitHash })
export type ClaimRelease = v.InferOutput<typeof claimRelease>

/**
 * Warum ein Pull Request auf seinen Start wartet: ein fremder Anspruch, die Grenze dieses Rechners (`limit`, workflows/86)
 * oder ein Grund von GitHub.
 */
export const claimWaitSchema = v.object({
  pull: pullNumber,
  reason: v.picklist(['claimed', 'limit', ...CLAIM_REASONS]),
  /** Nur bei `claimed`: der andere Rechner; `null`, wenn er unbekannt ist. */
  machine: v.optional(v.nullable(v.string()))
})
export type ClaimWait = v.InferOutput<typeof claimWaitSchema>

/** Setzt oder entfernt „Fastlane“ an einem Pull Request, auch ohne Datensatz im Projekt (workflows/90). */
export const fastlaneTarget = v.object({ ...claimTarget.entries, on: v.boolean() })
export type FastlaneTarget = v.InferOutput<typeof fastlaneTarget>

/** Was ein offener Ordner von GitHub für den Stapel weiß (workflows/90). `key` wie in `StackView`. */
const claimStand = v.object({
  /** Der Name des Ordners. */
  folder: v.string(),
  /** Der Ordner dieses Fensters. */
  own: v.boolean(),
  /** Fehlt, bis die Ansprüche einmal gelesen sind. */
  repository: v.optional(v.string()),
  /** Die Ansprüche auf offene Pull Requests, die noch nicht abgenommen sind. */
  claims: v.array(v.object({ ...pullClaimSchema.entries, key: v.string() })),
  /** Die Schlüssel der offenen Pull Requests mit „Fastlane“. */
  fastlane: v.array(v.string())
})
export type ClaimStand = v.InferOutput<typeof claimStand>
/** Je offenem Ordner, in dem etwas auf Pull Requests hört. */
export const claimStands = v.array(claimStand)
