/**
 * Die Fassungen einer Bindung im Dev-Browser (agent-driven-interactions/63, Q34): welche Fassung der Prüftab zuletzt
 * gültig geladen hat (mit ihrem Stand, einem SHA-256 der Einstiegsdatei oder `null` bei einer Dev-URL) und welche
 * die Nutzeransicht hat. Die Nutzeransicht wechselt nur mit einer bestätigten Übernahme; jede Übernahme steht mit
 * ihrer Zeit da, damit ein Hinweis die Fassung behält, in der der Nutzer markierte. Nur im Speicher dieses Laufs.
 *
 * Schlüssel ist Grant plus Prototyp, wie die Bindung (`dev-browser.ts`): Eine andere Identität hat eigene Fassungen.
 */

interface Versions {
  /** Die zuletzt gültig geprüfte Fassung; 1 beim Öffnen. */
  checked: number
  /** Ihr Stand; `undefined`, solange ihn kein `dev_refresh` las, `null` ohne festhaltbaren Stand. */
  stamp: string | null | undefined
  /** Der Prüftab lud nach einem gescheiterten `dev_refresh` womöglich ein anderes Dokument: kein Beleg zählt. */
  unsettled: boolean
  /** Die Übernahmen der Nutzeransicht, älteste zuerst; die Fassung 1 gilt von Anfang an. */
  adopted: { version: number; at: number }[]
}

/** Der Schlüssel einer Bindung. */
export const versionKey = (grantId: string, prototypeId: string): string => `${grantId}\u0000${prototypeId}`

export function createDevVersions(now: () => number = Date.now) {
  const byKey = new Map<string, Versions>()

  function of(key: string): Versions {
    let found = byKey.get(key)
    if (!found) {
      found = {
        checked: 1,
        stamp: undefined,
        unsettled: false,
        adopted: [{ version: 1, at: Number.NEGATIVE_INFINITY }]
      }
      byKey.set(key, found)
    }
    return found
  }

  return {
    /** Die geprüfte Fassung und ihr Stand. */
    checked(key: string): { version: number; stamp: string | null | undefined } {
      const { checked, stamp } = of(key)
      return { version: checked, stamp }
    },
    /** Die Fassung, der ein Beleg jetzt gilt; keine, solange der Prüftab ein ungeklärtes Dokument zeigt. */
    evidenced(key: string): number | undefined {
      const versions = of(key)
      return versions.unsettled ? undefined : versions.checked
    },
    /** Ein Neuladen scheiterte, nachdem es begann: Bis zur nächsten gültigen Fassung belegt nichts. */
    unsettle(key: string): void {
      of(key).unsettled = true
    },
    /** Eine neue gültige Fassung im Prüftab. */
    advance(key: string, stamp: string | null): number {
      const versions = of(key)
      versions.checked += 1
      versions.stamp = stamp
      versions.unsettled = false
      return versions.checked
    },
    /** Die Fassung der Nutzeransicht jetzt. */
    shown(key: string): number {
      return of(key).adopted.at(-1)?.version ?? 1
    },
    /** Die Fassung der Nutzeransicht zum Zeitpunkt `at` (ms seit 1970). */
    shownAt(key: string, at: number): number {
      let version = 1
      for (const adoption of of(key).adopted) if (adoption.at <= at) version = adoption.version
      return version
    },
    /** Die bestätigte Übernahme der geprüften Fassung `version` in die Nutzeransicht. */
    adopt(key: string, version: number): void {
      const versions = of(key)
      if (version !== versions.checked || versions.adopted.at(-1)?.version === version) return
      versions.adopted.push({ version, at: now() })
    },
    /** Die Bindung endet: ihre Fassungen mit ihr. */
    drop(key: string): void {
      byKey.delete(key)
    }
  }
}

export type DevVersions = ReturnType<typeof createDevVersions>
