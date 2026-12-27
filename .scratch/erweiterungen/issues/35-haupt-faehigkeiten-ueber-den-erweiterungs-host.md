---
stage: verify
---
# 35: Fähigkeiten im Hauptprozess für Nutzer-Erweiterungen über den Erweiterungs-Host

**What to build:** Eine Nutzer-Erweiterung bietet Fähigkeiten an, die der Kern im Hauptprozess nutzt (zuerst `message-delivery`; `review-threads` bleibt dem Kern vorbehalten, Entscheidung 3). Ihr Haupt-Teil läuft im Erweiterungs-Host (Q12), darum gehen Aufruf und Antwort über den MessagePort, geprüft mit den Schemas der Fähigkeit. Folgeticket zu [26](26-faehigkeiten-statt-einzel-haken.md), Entscheidung 6 (b). Abgespalten aus dem Review der Erweiterungs-Architektur vom 18. Dezember 2026 (Befund 4).

**Type:** task

**Blocked by:** 26, 27

**Status:** ready-for-agent

Plan: [spec.md](../spec.md) (Q8, Q12, Q20, Q23), [Architektur](../specs/architektur.md) §1 und §4, Ticket [12](12-erweiterungs-host-prozess.md), `src/shared/extension-api/own-contract.ts`, `src/shared/capabilities/`.

## Entscheidungen

Vom Nutzer am 2026-12-18 abgenommen.

1. Der Weg ist derselbe wie für den eigenen Vertrag `ext.<id>.*` (erweiterungen/12): Der Kern ruft, der Host leitet an den Haupt-Teil, beide Seiten prüfen mit denselben Schemas.
2. Was gilt, wenn der Anbieter im Host nicht rechtzeitig antwortet oder der Host abstürzt? **Entschieden (Nutzer, 2026-12-18):** (a) ein Ergebnis mit Grund aus der geschlossenen Menge der Fähigkeit, mit derselben Frist wie `activate`. Nach dem Review der Pläne (Nutzer, 2026-12-18) genauer:
   - `unavailable` gilt nur, wenn der Aufruf den Host nie erreichte (keine Instanz, keine Verbindung in der Frist, ungültige Eingabe). Dann verhält sich der Kern wie ohne Anbieter.
   - **Entschieden (Nutzer, 2026-12-20):** `unavailable` gilt nur, wenn der Aufruf den Host nie erreichte oder der Host meldet, dass der Code der Methode sicher nicht lief (z. B. `load-failed`, Teil vor dem Aufruf abgeschaltet).
   - Lief die Frist *nach* dem Senden ab oder stürzte der Host danach ab, liefert eine Methode, die schreibt (Marke `writes`, heute nur `deliver`), ihren eigenen Grund für „vielleicht“: `uncertain`, im Workflow `unknown`. So kommt keine Nachricht doppelt. Methoden, die nur lesen, liefern auch dann `unavailable`.
   - Für `review-threads.root` gilt weiter die Regel aus 27 (`unavailable` wirkt wie eine gescheiterte Zuordnung); über den Host läuft `review-threads` nach Entscheidung 3 nicht.
   Verworfen: (b) Warten bis zum Neustart des Hosts; immer `unavailable` auch nach dem Senden (Offen 1 a).
3. Welche Haupt-Fähigkeiten öffnet 35 für Nutzer? **Entschieden (Nutzer, 2026-12-18):** nur `message-delivery`. `review-threads` bleibt `OFFERED_BY: 'core'`, obwohl seine Haupt-Seite seit 27 ganz asynchron ist; ebenso `session-tools` (32) und `trust-exemption` (32, Q7). Asynchrone Methoden machen eine Fähigkeit nicht von selbst `'any'`; jede Öffnung für Nutzer ist eine eigene Entscheidung.

## Abnahmekriterien

- [x] Das Manifest nimmt Haupt-Fähigkeiten unter `capabilities` an (bis hier `invalid-manifest`, [26](26-faehigkeiten-statt-einzel-haken.md)). Prüfweg: Unit-Test in `tests/unit/shared/extension-api/manifest.test.ts`.
- [x] Eine Probe-Nutzer-Erweiterung bietet `message-delivery` aus ihrem Haupt-Teil an, und der Workflow stellt darüber zu. Prüfweg: Unit-Test mit Fake-Host unter `tests/unit/main/ipc/plugins/`.
- [x] Nur `message-delivery` ist für Nutzer geöffnet (Entscheidung 3): `review-threads` bleibt `OFFERED_BY: 'core'`; bietet eine Nutzer-Erweiterung `review-threads` an, ist ihr Manifest `invalid-manifest` mit Pfad `capabilities`. Prüfweg: Unit-Tests `tests/unit/shared/capabilities/catalog.test.ts` (`userMayOffer('review-threads') === false`) und `tests/unit/shared/extension-api/manifest.test.ts`.
- [x] Eingabe und Antwort werden auf beiden Seiten mit den Schemas der Fähigkeit geprüft; eine ungültige Antwort ist ein Ergebnis mit Grund, kein Wurf. Prüfweg: Unit-Test.
- [x] Erreicht ein Aufruf den Host nicht (keine Instanz, keine Verbindung in der Frist von `activate`, ungültige Eingabe), ist das `unavailable`, und der Kern verhält sich wie ohne Anbieter. **Entschieden (Nutzer, 2026-12-20):** `unavailable` gilt nur, wenn der Aufruf den Host nie erreichte oder der Host meldet, dass der Code der Methode sicher nicht lief (z. B. `load-failed`, Teil vor dem Aufruf abgeschaltet). Läuft die Frist nach dem Senden ab oder stürzt der Host danach ab, liefert `deliver` (`writes`) `uncertain` und der Workflow `unknown`; eine Methode, die nur liest, liefert `unavailable` (Entscheidung 2). Prüfweg: Unit-Test mit einem Host, der nicht antwortet, je vor und nach dem Senden.
- [x] `docs/erweiterungs-api.md` und `docs/breaking-changes.md` nennen den Weg. Prüfweg: Grep nach „Fähigkeit“ in beiden.

## Plan

Stand 2026-12-18, Planungs-Subagent, am Code geprüft. Baut auf den Plänen von 19, 25 und 26 auf:
- aus 26: Katalog `src/shared/capabilities/` (`names.ts` mit `OFFERED_BY`/`userMayOffer`, `define.ts` mit `MethodSpec.sync`, `checked.ts` mit `checkedImpl`), Register `createCapabilities(log, order)` mit `add/get/all/standIn` (`src/main/ipc/plugins/capabilities.ts`), Manifest-Feld `capabilities` mit `crossIssues`, `pluginProblem` mit `plugin-capability`, `lazyExtension.part('capabilities', name)`, `ExtensionModule.capabilities`, `localMessage` fragt `capabilities.get('message-delivery')`;
- aus 19: Aktivieren im Host beim ersten Gebrauch (`src/extension-host/activation.ts`), `registerPlugins` im Hauptprozess vor `hostOrder` (Offen 4 dort, entschieden a, mit der gemeinsamen Funktion für `name-conflict`);
- aus 25: `manifestToPlugin`, Register-Folge `[...core, ...eingetragene]`;
- aus 27 (vorher gelandet): `review-threads` mit ganz asynchroner Haupt-Seite.

### Befunde am Code, die den Plan tragen

- **Der Weg des eigenen Vertrags ist fast passend.** `ExtensionHost.call` (`src/main/ipc/plugins/extension-host.ts:276`) sendet `extension-host.called` und wartet auf `reply`. Aber: Frist `HOST_TIMING.callMs` (30 s), nicht `HOST_ACTIVATE_MS` (10 s, Entscheidung 2); `name` ist `cliName` (kebab-case) und gilt im Host als Eintrag von `contract` (`run.ts:126`). Eine Fähigkeit braucht darum einen eigenen Eintrag im Vertrag, der nicht mit einem Handler-Namen kollidieren kann.
- **Schemas des Kerns, nicht des Bündels.** Beim eigenen Vertrag prüft der Host mit den Schemas der Erweiterung (Standard Schema, `own-contract.ts`). Bei einer Fähigkeit gehören die Schemas dem Kern (`src/shared/capabilities/*`), und der Host ist Kern-Code: Er prüft mit genau diesen Valibot-Schemas (`checkedImpl` aus 26), der Hauptprozess noch einmal mit denselben.
- **Instanzen statt `id`.** `capabilities.add(id, …)` gilt je Erweiterung; der Host führt je Instanz (`<id>` oder `<id>.<scope>`). Der eigene Vertrag wählt mit `keyOf(id, folderOf(sender))` (`routes/user-extensions.ts:61`); ein Aufruf einer Fähigkeit hat keinen Absender (Offen 2).
- **`reject` und `unknown` sind im Workflow verschieden.** `unavailable` → `localMessage` gibt `reject` → Zustand `rejected` (`src/shared/workflows/engine/events.ts:115`): „nicht zugestellt“. `uncertain` → `unknown` → Zustand `unknown`. Eine Frist, die *nach* dem Senden an den Host abläuft, heißt aber „vielleicht zugestellt“ (Offen 1).
- **Kein Code für Kern-Anbieter ändert sich.** Der Workflow fragt seit 26 schon `capabilities.get('message-delivery')`; ein Stellvertreter für den Host ist für ihn ein Anbieter wie die Inbox.

### Festlegungen (aus Ticket, Spec und Hausstil)

- **`OFFERED_BY` bleibt eine ausdrückliche Tabelle.** 35 schaltet nur `message-delivery` auf `'any'` (Entscheidung 3). `review-threads` bleibt `'core'`, obwohl 27 die Haupt-Seite ganz asynchron gebaut hat; ebenso `session-tools` aus 32 (`'core'`, vorerst). Asynchron ist nötig, nicht hinreichend: Jede Öffnung für Nutzer ist eine eigene Entscheidung und eine Zeile in `names.ts`.
- **`trust-exemption` bleibt für immer `core`** (32, Entscheidung 4; Q7). Die Regel hängt nicht an `sync` (sie muss auch halten, wenn `covers` einmal asynchron wird), sondern steht mit Namen in einem Test. Dazu eine Typsperre: Eine Fähigkeit mit synchroner Haupt-Methode kann nicht `'any'` sein.
- **Drei Sperren für Nutzer, jede mit Test:**
  1. Manifest: `crossIssues` meldet `invalid-manifest` mit Pfad `capabilities` für `!userMayOffer(name)` (26) und neu für eine Haupt-Fähigkeit ohne `main`-Eintrag.
  2. Register: `pluginProblem` meldet `plugin-capability:<id>:<name>` (26), geprüft mit einer Probe über `manifestToPlugin` (Spread am Leser vorbei).
  3. Hauptprozess: Wer Stellvertreter anmeldet (`host-capabilities.ts`), prüft `userMayOffer` selbst noch einmal und liest die Namen nur aus dem Manifest, das der Kern las (`MainPart.manifest`), nie aus etwas, das der Host-Prozess schickt. Im Host weist `run.ts` einen Aufruf ab, dessen Name nicht im Manifest der Instanz steht oder `!userMayOffer` ist (→ `unavailable`).
- **Eine Frist ab dem Senden:** `HOST_ACTIVATE_MS` (10 s) vom Senden bis zur Antwort, auch wenn der erste Aufruf die Aktivierung auslöst (19). Kein zweiter Zähler im Host für die Methode; der Host hat für `activate` seine eigene Frist wie heute.
- **Gründe:** Jeder `CallReason` vor dem Senden (`not-sent`: keine Instanz, keine Verbindung in der Frist, ungültige Eingabe) endet als `unavailable`. Nach dem Senden (`timeout`, `not-running` durch Absturz) endet er bei einer Methode mit `writes` als ihr Grund `writes.maybe` (`uncertain`), sonst als `unavailable` (Entscheidung 2, Offen 1). Die eigenen Gründe der Fähigkeit gehen unverändert durch.
- **Warten auf den Host innerhalb der Frist:** Steht die Instanz in der Menge, ist aber noch keine Verbindung da (Host startet gerade), wartet der Aufruf auf `opened`, höchstens bis zur Frist. Sonst ginge eine Zustellung beim Start der App verloren.
- **Folge der Anbieter:** Kern vor Nutzer, nach dem Register im Hauptprozess (19, Schritt 7; Offen 4 dort entschieden a). Fenster und Hauptprozess kommen so zum selben Anbieter.
- **Instanz nach Q16 (Offen 2, entschieden a):** Hat die Eingabe ein Feld `environment`, wählt `keyOf(id, environment)`: Nutzerdaten vor Ordner, aus einem Ordner nur die vertraute Instanz dieser Umgebung. Ohne `environment` nur die Instanz aus den Nutzerdaten. Keine Instanz → `unavailable`.
- **Schmale Typen (Offen 3, entschieden c):** `api.ts` bekommt eigene Typen je Fähigkeit, die Nutzer anbieten (`MessageDeliveryOffer`); ein Typtest im Repo hält sie gleich mit `ImplOf<…, 'main'>`. Das Typenpaket wächst um keine Datei.

### Typen-Skizze

```ts
// src/shared/capabilities/names.ts (26), geändert
export const OFFERED_BY = {
  'message-delivery': 'any',        // 35: über den Erweiterungs-Host
  'agent-directory': 'any', 'worktree-view': 'any',
  'review-threads': 'core',         // asynchron seit 27, für Nutzer nicht geöffnet (35, Entscheidung 3)
  // später: 'session-tools': 'core' (32, vorerst); 'trust-exemption': 'core' für immer (32, Q7)
} as const satisfies Record<CapabilityName, 'any' | 'core'>

// src/shared/capabilities/index.ts (26), neu: Typsperre
type SyncMain<N> = /* true, wenn eine Methode unter `main` `sync: true` hat */
type UserOfferable = { [N in CapabilityName]: SyncMain<N> extends true ? 'core' : 'any' | 'core' }
OFFERED_BY satisfies UserOfferable     // scheitert beim Übersetzen, wenn eine synchrone Haupt-Fähigkeit 'any' wird
export type HostCapabilityName = /* Namen mit `main` und OFFERED_BY 'any' */

// src/shared/capabilities/define.ts (26), geändert: Marke für Methoden, die schreiben (Offen 1)
interface MethodSpec<I, O, R extends string, Sync extends boolean> {
  // … wie in 26
  /** Schreibt die Methode, gilt nach dem Senden bei Frist oder Absturz `maybe` statt `unavailable`. */
  readonly writes?: { readonly maybe: R }
}
// message-delivery.ts: deliver: method({ …, reasons: ['uncertain'], writes: { maybe: 'uncertain' } })

// src/shared/extension-api/api.ts, neu: schmale Typen für Autoren (Offen 3)
export interface MessageDeliveryOffer {
  deliver(input: { environment: string; text: string; target: string }):
    Promise<{ value: { threadId: string } } | { reason: 'uncertain' | 'unavailable' }>
}
// Typtest im Repo: MessageDeliveryOffer und ImplOf<'message-delivery', 'main'> sind gegenseitig zuweisbar.

// src/shared/capabilities/checked.ts (26), neu exportiert
/** Schema der Antwort einer Methode: `{ value }` nach `output` oder `{ reason }` aus `reasons` + `unavailable`. */
export function resultSchema(method: MethodSpec<…>): v.GenericSchema
/** Prüft eine rohe Antwort (aus dem Host); ungültig → `{ reason: 'unavailable' }`, ins Protokoll nur die Art. */
export function checkedAnswer(method, raw, log): CapabilityResult<…>

// src/shared/contract/extension-host.ts, neuer Eintrag (Antwort wie bisher über `reply`)
capability: event('extension-host.capability', v.object({
  call: callId, key: instanceKey,
  capability: v.picklist(CAPABILITY_NAMES),
  method: v.pipe(v.string(), v.maxLength(64), v.regex(/^[a-z][A-Za-z0-9]*$/)),
  input: v.unknown()
}), host)

// src/main/ipc/plugins/extension-host.ts, neu an `ExtensionHost`
/** Ruft eine Methode einer Fähigkeit der Instanz `key`; Frist `HOST_ACTIVATE_MS` ab Senden, wartet auf `opened`.
 *  `not-sent`, wenn der Aufruf den Host nie erreichte; `timeout`/`not-running` danach (Entscheidung 2). */
callCapability(key: string | undefined, capability: CapabilityName, method: string, input: unknown): Promise<Answer | Refused<'not-sent'>>
/** Meldet jede Änderung der Menge, die läuft (Start, Ende, Fehlschlag, Abschalten, Ordner zu). */
onParts(listener: (parts: readonly MainPart[]) => void): Disposable

// src/main/ipc/plugins/host-capabilities.ts (neu)
export function hostCapabilities(options: {
  capabilities: Pick<Capabilities, 'add'>
  host: Pick<ExtensionHost, 'callCapability' | 'onParts'>
  keyOf(id: string, environment?: AbsolutePath): string | undefined   // UserExtensions.keyOf
  log: Pick<Logger, 'error'>
}): Disposable
// je `id` mit laufender Instanz und Haupt-Fähigkeit N aus `manifest.capabilities` (nur `userMayOffer(N)`):
// capabilities.add(id, N, hostProxy(N, id)); fällt die Instanz aus der Menge, endet die Anmeldung.
// hostProxy: je Methode der Seite `main`: Eingabe mit dem Schema prüfen (ungültig → `unavailable`),
// Instanz wählen (Offen 2), `callCapability`, Antwort mit `checkedAnswer` prüfen;
// `not-sent` → `unavailable`; `timeout`/`not-running` → `writes.maybe` bei schreibenden Methoden, sonst `unavailable`.
```

Bündel einer Nutzer-Erweiterung (Haupt-Teil):

```js
export default {
  capabilities: {
    'message-delivery': { async deliver({ environment, text, target }) { /* … */ return { value: { threadId } } } }
  }
}
```

### Dateien

Neu:
- `src/main/ipc/plugins/host-capabilities.ts`: Anmelden und Abmelden der Stellvertreter, `hostProxy` (siehe Skizze). Eigene Datei, weil `extension-host.ts` (304 Zeilen) sonst über die Grenze wächst.
- `src/extension-host/capabilities.ts`: Antwort im Host auf `extension-host.capability`: Name im Manifest der Instanz und `userMayOffer`, sonst `unavailable`; Aktivieren über `activation.ts` (19) wie bei `called`; `enter(key)` vor dem Code; `extension.part('capabilities', name)` (26), Umsetzung mit `checkedImpl(name, 'main', …)` (prüft Eingabe und Antwort), Methode rufen, `reply({ call, answer: { output: ergebnis } })`. `run.ts` (144 Zeilen) bekommt nur die Anmeldung (`area.onCapability(…)`).
- Fixtures:
  - `fixtures/erweiterungen/manifeste/gueltig/mit-haupt-faehigkeit.json` (`capabilities: ['message-delivery']`, `main`).
  - `fixtures/erweiterungen/manifeste/ungueltig/haupt-faehigkeit-ohne-main.json`.
  - `fixtures/erweiterungen/manifeste/ungueltig/faehigkeit-nur-kern.json` (`capabilities: ['trust-exemption']`, `main`) legt 32 an, das nach 35 landet (siehe Schritt 1).

Geändert:
- `src/shared/capabilities/names.ts`: `OFFERED_BY['message-delivery'] = 'any'`; `review-threads` bleibt `'core'` (Kommentar: Entscheidung 3); Kommentar zu `session-tools` und `trust-exemption` (32).
- `src/shared/capabilities/define.ts`: `MethodSpec.writes` (Offen 1); `message-delivery.ts`: `deliver` mit `writes: { maybe: 'uncertain' }`.
- `src/shared/capabilities/index.ts`: Typsperre `UserOfferable`, `HostCapabilityName`.
- `src/shared/capabilities/checked.ts`: `resultSchema`, `checkedAnswer` exportiert (vorher intern in `checkedImpl`).
- `src/shared/extension-api/manifest.ts`: in `crossIssues` neu „Haupt-Fähigkeit ohne `main`“ (Pfad `capabilities`); der Satz „bis 35“ fällt.
- `src/shared/extension-api/api.ts`: `ExtensionModule.capabilities` gilt jetzt auch im Haupt-Teil; schmale Typen `MessageDeliveryOffer` (und je weitere Fähigkeit, die Nutzer anbieten, eine solche Form) nach Offen 3 (c).
- `src/shared/extension-api/lazy.ts`: Kommentar; `part('capabilities', name)` aus 26 reicht, kein neuer Weg.
- `src/shared/contract/extension-host.ts`: Eintrag `capability` (Skizze), Kopfkommentar.
- `src/main/ipc/plugins/extension-host.ts`: `callCapability` (eigene Frist, Warten auf `opened`, `not-sent` vor dem Senden, teilt `pending`/`reply`/`settleAll` mit `call`), `onParts` (gerufen in `start`, `stop`, `fail`); Kopfkommentar. Etwa 35 Zeilen.
- `src/extension-host/run.ts`: Anmeldung von `capabilities.ts`; Kopfkommentar.
- `src/extension-host/activation.ts` (19): erster Aufruf einer Fähigkeit ist ein Auslöser wie `called`.
- `src/main/app/extension-host-parts.ts`: neue Option `capabilities`, baut `hostCapabilities({ capabilities, host, keyOf: userExtensions.keyOf, log })`, `dispose` dazu; `userExtensions`-`Pick` um `keyOf`.
- `src/main/app/compose.ts`: `capabilities` aus `composeContributions` an `extensionHostParts` (1 Zeile in `hostOptions`).
- `src/main/app/contribution-parts.ts`: `order` aus dem Register im Hauptprozess (19), Kern vor Nutzer.
- Erzeugt: `packages/extension-api/types/**` (Offen 3: nur `api.d.ts` ändert sich, keine neue Datei).

Gelöscht: `fixtures/erweiterungen/manifeste/ungueltig/faehigkeit-im-haupt.json` aus 26 (wird gültig; ersetzt durch `gueltig/mit-haupt-faehigkeit.json`).

### Schritte

1. **Katalog umschalten** (Kriterium 1, Teil).
   - `OFFERED_BY['message-delivery'] = 'any'`; Typsperre `UserOfferable`; `HostCapabilityName`.
   - `resultSchema`/`checkedAnswer` aus `checked.ts` exportieren.
   - `OFFERED_BY['review-threads']` bleibt `'core'` (Entscheidung 3); nur ein Kommentar in `names.ts`.
   - `MethodSpec.writes`; `deliver` mit `writes: { maybe: 'uncertain' }` (Offen 1).
   - 32 landet nach 35 und kennt `trust-exemption` hier noch nicht. 35 prüft die Typsperre und `userMayOffer` für jeden Namen mit synchroner Haupt-Methode; die Fälle mit dem Namen `trust-exemption` (Katalog, Manifest, Register, `host-capabilities`) ergänzt 32.
2. **Manifest** (Kriterium 1).
   - `crossIssues`: Haupt-Fähigkeit ohne `main` → Pfad `capabilities`. `faehigkeit-im-haupt.json` fällt, `mit-haupt-faehigkeit.json` kommt.
   - `validate_manifest` geht über `readManifest` und meldet so denselben Pfad.
3. **Vertrag und Aufsicht** (Kriterien 3, 4).
   - Eintrag `extension-host.capability`.
   - `callCapability` mit Frist `HOST_ACTIVATE_MS` und Warten auf `opened`; ohne Instanz oder ohne Verbindung in der Frist `not-sent`; Absturz (`settleAll`) und Abbau beenden gesendete mit `not-running`.
   - `onParts`.
4. **Host-Seite** (Kriterien 2, 3).
   - `src/extension-host/capabilities.ts`, Anmeldung in `run.ts`, Auslöser in `activation.ts`.
   - Prüfung mit `checkedImpl`: ungültige Eingabe, ungültige Antwort oder Wurf → `{ reason: 'unavailable' }` als `output`, nie ein Wurf; ins Protokoll nur die Art.
5. **Hauptprozess-Seite** (Kriterien 2, 3, 4).
   - `host-capabilities.ts` mit `hostProxy`: prüft Eingabe vor dem Senden, Antwort danach (`checkedAnswer`), wählt die Instanz nach Q16 (Offen 2), bildet `not-sent` auf `unavailable` ab und `timeout`/`not-running` nach dem Senden auf `writes.maybe` bzw. `unavailable` (Offen 1).
   - Verdrahtung in `extension-host-parts.ts`, `compose.ts`, `contribution-parts.ts` (`order`).
   - Abschalten, Fehlschlag, Absturz zweimal, Ordner zu und abgesicherter Start nehmen den Stellvertreter ohne Neustart heraus (`onParts`); der Kern fällt auf den nächsten Anbieter zurück oder verhält sich wie ohne.
6. **Typenpaket** nach Offen 3 (c): schmale Typen in `api.ts` und ihr Typtest; `MINIMAP_API_TYPES=write npx vitest run --project lint tests/lint/typenpaket.test.ts`. Die Erlaubnisliste aus 34 wächst nicht.
7. **Doku** (Kriterium 5), siehe unten.

### Tests

| Datei | Projekt | Was |
|---|---|---|
| `tests/unit/shared/capabilities/catalog.test.ts` (aus 26) | node | Der Fall „wer `main` hat, ist `core` (bis 35)“ wird: „jede Fähigkeit mit synchroner Haupt-Methode ist `core`“, „nur `message-delivery` ist `any`; `review-threads` ist `core`, `userMayOffer('review-threads') === false`“ und „nur `deliver` hat `writes`“. Mit Namen ergänzt 32 (landet nach 35, Schritt 1): `OFFERED_BY['trust-exemption']` ist `'core'` und `userMayOffer('trust-exemption')` ist `false` (Q7, 32), unabhängig von `sync`. Typtest mit `@ts-expect-error`: ein Katalog mit synchroner Haupt-Methode und `'any'` übersetzt nicht. |
| `tests/unit/shared/capabilities/checked.test.ts` (aus 26) | node | `checkedAnswer`: gültiger Wert, eigener Grund (`uncertain`) durch; fremder Grund, falsche Form, `undefined` → `unavailable`. |
| `tests/unit/shared/extension-api/manifest.test.ts` | node | Kriterium 1: `mit-haupt-faehigkeit.json` gültig; `haupt-faehigkeit-ohne-main.json` und (mit 32) `faehigkeit-nur-kern.json` → `invalid-manifest` mit `issues: ['capabilities']`. |
| `tests/unit/main/adapters/extension-tools/offline.test.ts` | node | `validate_manifest` mit `faehigkeit-nur-kern.json` bzw. `haupt-faehigkeit-ohne-main.json` → Pfad `capabilities`. |
| `tests/unit/shared/plugins/register.test.ts` (aus 25) | node | Probe über `manifestToPlugin` mit `trust-exemption` (Spread am Leser vorbei) → `plugin-capability`; mit `message-delivery` jetzt ohne Problem. |
| `tests/unit/main/ipc/plugins/extension-host.test.ts` | node | `callCapability`: sendet `extension-host.capability`, gibt `reply` zurück; ohne Antwort nach `HOST_ACTIVATE_MS` (nicht `callMs`) `timeout`; vor `opened` wartet es und geht nach dem Verbinden hinaus; Absturz und Abbau → `not-running`. `onParts` bei Start, Fehlschlag und Abschalten. |
| `tests/unit/main/ipc/plugins/host-capabilities.test.ts` (neu) | node | Kriterien 2–4 mit Fake-Host (Aufsicht aus `createExtensionHost` mit `fakeHosts`/`fakeConnection` wie in `extension-host.test.ts`, Register aus `createCapabilities`): (a) Probe `zusteller` mit `message-delivery`: der Workflow-Weg `capabilities.get('message-delivery').deliver(…)` liefert `{ value: { threadId } }`; (b) ungültige Antwort (`{ value: { threadId: '' } }`, fremder Grund) → `unavailable`, kein Wurf; ungültige Eingabe geht gar nicht hinaus; (c) Host antwortet nicht → nach `HOST_ACTIVATE_MS` `unavailable`; Absturz während des Aufrufs → `unavailable`; (d) abgeschaltet, Ordner zu oder fehlgeschlagen → Anbieter fällt ohne Neustart heraus; (e) mit Kern-Anbieter (Probe wie `inbox`) zuerst steht der Nutzer zurück, ohne ihn stellt der Nutzer zu; (f) ein Manifest mit `trust-exemption` (Cast im Test, am Leser vorbei) meldet keinen Stellvertreter an, `get('trust-exemption')` bleibt beim Kern-Anbieter bzw. `undefined`; (g) Instanzwahl nach Offen 2: Nutzerdaten vor Ordner, aus einem Ordner nur die vertraute Instanz der Umgebung, ohne Instanz `unavailable`; (h) Offen 1: keine Verbindung in der Frist → `unavailable`, Frist nach dem Senden oder Absturz danach → `deliver` gibt `uncertain`. |
| `tests/unit/main/app/workflow-actors.test.ts` | node | Neue Fälle (keine alte `expect`-Zeile ändert sich): Nutzer-Anbieter liefert → `complete` mit `threadId`; `unavailable` (nie gesendet) → `reject` wie ohne Anbieter; `uncertain` (Frist nach dem Senden) → `unknown`. |
| `tests/unit/shared/extension-api/api.test.ts` (bestehend, sonst neu) | node | Typtest (Offen 3): `MessageDeliveryOffer` und `ImplOf<'message-delivery', 'main'>` sind gegenseitig zuweisbar. |
| `tests/unit/extension-host/run.test.ts` bzw. neu `capabilities.test.ts` | node | Host-Seite: Aufruf geht an `capabilities['message-delivery'].deliver` des Bündels, geprüft mit den Schemas des Kerns; ungültige Eingabe erreicht den Code nicht; ungültige Antwort, Wurf, unbekannte Methode, Name nicht im Manifest oder `!userMayOffer` → `output: { reason: 'unavailable' }`; `enter` vor dem Code; erster Aufruf aktiviert (19). |
| `tests/unit/main/ipc/extension-host-round-trip.test.ts` (neu, oder Fall in `extension-events-round-trip.test.ts`) | node | Beide Seiten echt: `runHost` gegen die Aufsicht über `channelMain` (`tests/connection-ipc/node-port`), Bündel im Test. Belegt „beide Seiten prüfen“ ohne gestellte Antwort. |
| `tests/unit/shared/contract/channels.test.ts` | node | unverändert grün (neuer Kanal kebab-case, einmalig) |
| `tests/lint/typenpaket.test.ts`, `zone-der-erweiterungen.test.ts`, `ergebnisformen.test.ts` | lint | grün; `host-capabilities.ts` in der Zone des Plugin-Hosts im Hauptprozess, `src/extension-host/capabilities.ts` in der Zone des Hosts |

Kein neuer Fake unter `tests/fakes/`: `fakeHosts` und `supervised` stehen schon in `extension-host.test.ts`. Brauchen zwei Testdateien sie, ziehen sie nach `tests/fakes/extension-host.ts`.

### Prüfbefehle für den Umsetzer

- Typprüfungen, inkrementell wie `npm run typecheck`:
  - `npx tsc --noEmit --incremental --tsBuildInfoFile .tsbuildinfo/node.tsbuildinfo -p tsconfig.node.json`
  - `node --max-old-space-size=4096 node_modules/vue-tsc/bin/vue-tsc.js --noEmit --incremental --tsBuildInfoFile .tsbuildinfo/web.tsbuildinfo -p tsconfig.web.json`
  - `npx tsc --noEmit --incremental --tsBuildInfoFile .tsbuildinfo/e2e.tsbuildinfo -p tests/e2e/tsconfig.e2e.json`
- Tests: `npx vitest run --project node tests/unit/shared/capabilities tests/unit/shared/extension-api tests/unit/shared/plugins tests/unit/shared/contract tests/unit/main/ipc/plugins tests/unit/main/ipc/extension-host-round-trip.test.ts tests/unit/main/app/workflow-actors.test.ts tests/unit/main/adapters/extension-tools tests/unit/extension-host`
- Lint: `npx vitest run --project lint tests/lint/typenpaket.test.ts tests/lint/zone-der-erweiterungen.test.ts tests/lint/ergebnisformen.test.ts`, `npx oxlint`, `npm run quality:change`.
- Greps: „Fähigkeit“ in `docs/erweiterungs-api.md` und `docs/breaking-changes.md`; `bis 35|bis erweiterungen/35` in `src/` (leer).

### Doku

- `docs/breaking-changes.md`, §Erweiterungs-API, neuer Absatz, Skizze:
  > **Haupt-Fähigkeiten über den Erweiterungs-Host** (erweiterungen/35, Stand <Datum>):
  > - Nutzer-Erweiterungen bieten jetzt auch `message-delivery` an. Das Manifest nennt sie unter `capabilities`, das `main`-Bündel gibt die Umsetzung unter `capabilities` (`{ 'message-delivery': { deliver } }`). Ohne `main` ist das `invalid-manifest` mit Pfad `capabilities`.
  > - Der Kern ruft über den MessagePort (`extension-host.capability`); Host und Kern prüfen Eingabe und Antwort mit den Schemas des Kerns (`src/shared/capabilities/`). Erreicht ein Aufruf den Host nicht innerhalb von 10 s (`HOST_ACTIVATE_MS`, auch beim ersten Aufruf mit Aktivierung), ist das `unavailable`, und der Kern verhält sich wie ohne Anbieter. Läuft die Frist nach dem Senden ab oder stürzt der Host danach ab, liefert `deliver` `uncertain` (Zustand `unknown`), damit keine Nachricht doppelt kommt.
  > - Fähigkeiten mit synchronen Haupt-Methoden und `trust-exemption` bleiben Kern-Erweiterungen vorbehalten.
  > - Weg für bestehende Erweiterungen: keiner nötig, es kommt nur etwas hinzu. Ein Manifest, das bisher mit `message-delivery` als ungültig galt, ist jetzt gültig, wenn es `main` hat.
  > - Typenpaket: schmale Typen `MessageDeliveryOffer` in `api.d.ts`, keine neue Datei.
  > - `review-threads` bleibt Kern-Erweiterungen vorbehalten; im Manifest einer Nutzer-Erweiterung ist es `invalid-manifest` mit Pfad `capabilities`.
- `docs/erweiterungs-api.md`:
  - Tabelle des Manifests, Zeile `capabilities` (aus 26): Haupt-Fähigkeiten brauchen `main`; `trust-exemption` nie.
  - Abschnitt „Fähigkeiten“ (aus 26) um „Im Haupt-Teil (erweiterungen/35)“: Form des Bündels, Prüfung mit den Schemas des Kerns, Frist 10 s ab Senden, `unavailable`, welche Instanz antwortet (Offen 2), Abschalten ohne Neustart, „steht zurück“ hinter der Inbox.
  - Abschnitt „Haupt-Teil im Erweiterungs-Host“: ein Satz, dass der Kern neben `ext.<id>.*` auch Fähigkeiten ruft (`extension-host.capability`).
- `.scratch/erweiterungen/specs/architektur.md` §5, Zeile „Fähigkeit“ (aus 26): „Nutzer erst Renderer (35)“ wird „Nutzer im Renderer direkt, im Hauptprozess über den Erweiterungs-Host (MessagePort, Schemas des Kerns auf beiden Seiten, Frist `HOST_ACTIVATE_MS`, sonst `unavailable`); synchrone Haupt-Methoden und `trust-exemption` nur Kern“. §1 (Schichten): ein Halbsatz, dass Fähigkeiten denselben Weg wie `ext.<id>.*` nehmen.
- `docs/howto/neue-kern-erweiterung.md`, Abschnitt „Fähigkeiten“ (aus 26): Eine neue Haupt-Fähigkeit, die Nutzer anbieten dürfen, hat nur asynchrone Methoden und `OFFERED_BY: 'any'`; die Typsperre prüft das. Asynchron allein öffnet nichts: `'any'` setzt erst eine eigene Entscheidung (Beispiele `review-threads`, `session-tools`).
- `GLOSSARY.md`, Eintrag **Fähigkeit** (aus 26): Satz „Nutzer-Erweiterungen bieten Haupt-Fähigkeiten über den Erweiterungs-Host an; antwortet er nicht, gilt `unavailable`.“
- `docs/architecture.md`: im Punkt „Erweiterungs-Host“ ein Satz zu `host-capabilities.ts`.

### Gemeinsame Dateien

- **Angefasst:** `compose.ts` (1 Zeile, `capabilities` an `extensionHostParts`).
- **Nicht angefasst:** `src/main/ipc/routes/all.ts`, `src/main/ipc/plugins/contributions.ts`, `src/renderer/src/frame/plugin-slots.ts`, `corePlugins`, `mainPlugins`, `rendererPlugins`. Der Workflow (`workflow-actors.ts`) ändert sich nicht.
- **Weiter geteilt:** `src/shared/capabilities/names.ts`, `checked.ts`, `index.ts` mit 26, 27 und 32; `manifest.ts` mit 24, 26, 28, 29; `src/shared/contract/extension-host.ts`, `src/main/ipc/plugins/extension-host.ts`, `src/extension-host/run.ts` und `activation.ts` mit 19; `app/extension-host-parts.ts` und `contribution-parts.ts` mit 19, 26 und 32; `api.ts` und `packages/extension-api/types/**` mit 26 und 34; Doku mit 26, 27 und 32.

### Risiken

- **Reihenfolge mit 32:** 35 landet vor 32, den Namen `trust-exemption` gibt es hier noch nicht. Die Typsperre (synchrone Haupt-Methode → `core`) hält die Regel schon; die Fälle mit Namen ergänzt 32 (Schritt 1).
- **Reihenfolge mit 19:** 19 ist vorher gelandet; `activation.ts` und das Register im Hauptprozess sind da.
- **Frist mit Aktivierung:** Ein Bündel, dessen `activate` fast 10 s braucht, lässt den ersten Aufruf ins `unavailable` laufen, obwohl es danach bereit ist. So entschieden (Entscheidung 2); im Protokoll steht `timeout` mit Instanz.
- **Doppelte Zustellung:** durch `writes` ausgeschlossen (Offen 1); die Grenze „gesendet“ ist der Moment, in dem `callCapability` die Nachricht an den Port gibt.
- **Zeilen:** `extension-host.ts` wächst auf etwa 340 Zeilen; mehr kommt in `host-capabilities.ts`.

### Offen (Nutzer): Entschieden am 2026-12-18

1. **Frist oder Absturz, *nachdem* der Aufruf beim Host ankam, bei `message-delivery`.** Entscheidung 2 sagt `unavailable`. Der Workflow macht daraus `reject`, also „nicht zugestellt“ (Zustand `rejected`). Vielleicht hat die Erweiterung aber schon zugestellt. Wiederholt jemand den Schritt, kommt die Nachricht doppelt.
   - (a) Wie entschieden: immer `unavailable` → `reject`.
   - (b) `unavailable` nur, wenn der Aufruf den Host nie erreichte (keine Instanz, keine Verbindung in der Frist, ungültige Eingabe). Lief die Frist nach dem Senden ab oder stürzte der Host danach ab, gilt für eine Methode, die schreibt, ihr eigener Grund für „vielleicht“ (`uncertain` → `unknown`). So hält es die Inbox heute bei einem Schreibfehler. Dafür bekommt `MethodSpec` eine Marke `writes: true` (nur `deliver`).
   - **Entschieden (Nutzer, 2026-12-18):** (b); Entscheidung 2 und Kriterium 4 sind angepasst. Verworfen: (a). „Wie ohne Anbieter“ bleibt für alles, was nie ankam. Der Status sagt nichts Falsches („nicht zugestellt“), und vorsichtig mit laufender Arbeit heißt hier: keine zweite Nachricht.
2. **Welche Instanz antwortet?** Eine Fähigkeit hat keinen Absender, aus dessen Ordner der Kern die Instanz wählt.
   - (a) Hat die Eingabe ein Feld `environment` (bei `message-delivery` ja), wählt `keyOf(id, environment)`: Nutzerdaten vor Ordner (Q16), aus einem Ordner nur die vertraute Instanz dieser Umgebung. Ohne `environment` nur die Instanz aus den Nutzerdaten. Gibt es für diese Umgebung keine Instanz, ist das `unavailable` (der Nutzer-Anbieter steht dann trotzdem vor dem nächsten Nutzer).
   - (b) Nur Instanzen aus den Nutzerdaten bieten Haupt-Fähigkeiten an; eine Erweiterung aus `.minimap/extensions/` kann es nicht.
   - **Entschieden (Nutzer, 2026-12-18):** (a), Instanz nach Q16. Verworfen: (b). Sie folgt Q16 und der Wahl beim eigenen Vertrag. Eine vertraute Erweiterung eines Ordners stellt nur für diesen Ordner zu.
3. **Typen im Typenpaket für `ExtensionModule.capabilities`.** 26 lässt `Record<string, object>` und verschiebt die Typen auf 35.
   - (a) Bleibt `Record<string, object>`; die Formen stehen nur in `docs/erweiterungs-api.md`.
   - (b) `ImplOf` aus dem Katalog ins Paket. Das zieht `capabilities/define.ts`, `message-delivery.ts` und `agent-profiles/model.ts` samt Abhängigkeiten in die Erlaubnisliste von 34.
   - (c) Schmale, eigene Typen in `api.ts` (`MessageDeliveryOffer` mit `deliver(input): Promise<{ value: { threadId: string } } | { reason: 'uncertain' | 'unavailable' }>`). Ein Typtest im Repo prüft, dass sie zu `ImplOf<'message-delivery', 'main'>` passen. Das Paket wächst um keine Datei.
   - **Entschieden (Nutzer, 2026-12-18):** (c), schmale Typen. Verworfen: (a), (b). Autoren bekommen Typen, die Erlaubnisliste bleibt klein, und der Typtest verhindert, dass beide Formen auseinanderlaufen.

### Abweichungen vom Ticket

- **Kriterium 1, „bis hier `invalid-manifest`“:** Dazu kommt eine neue Prüfung: Eine Haupt-Fähigkeit ohne `main`-Eintrag ist `invalid-manifest` (Pfad `capabilities`). Ohne Haupt-Teil gäbe es nichts, das antwortet.
- **Kriterium 4, Frist:** Sie läuft ab dem Senden, einschließlich der Aktivierung beim ersten Aufruf (19). Das ist eine Lesart von „mit der Frist von `activate`“.
- **Kriterium 4 und Entscheidung 2:** `unavailable` gilt nur, wenn der Aufruf den Host nie erreichte; danach liefert eine schreibende Methode `uncertain` (Offen 1, entschieden b; Kriterium und Entscheidung sind angepasst).
- **Über das Ticket hinaus:** `trust-exemption` bleibt mit Namen nur Kern; Typsperre und drei Sperren mit Tests (Auftrag aus 32, Entscheidung 4).
- **Fixture aus 26** `ungueltig/faehigkeit-im-haupt.json` fällt weg. Sie wird gültig.

## Comments

2026-12-18: Review der Pläne eingearbeitet (Entscheidungen des Nutzers, siehe spec.md Nachtrag): Blocked by 27 dazu; Entscheidung 2 und Kriterium 4 nach Offen 1 (b) (`unavailable` nur ohne Senden, `uncertain` → `unknown` für schreibende Methoden); Instanz nach Q16; schmale Typen; `review-threads` wird `any`.

2026-12-18: Entscheidung des Nutzers eingearbeitet (spec.md Nachtrag, Punkt 2 und 7): 35 öffnet nur `message-delivery`; `review-threads` bleibt `OFFERED_BY: 'core'` (Entscheidung 3, neues Kriterium), `session-tools` ebenso (32). Damit ist der Eintrag oben „`review-threads` wird `any`“ überholt.

2026-12-20 (Umsetzung, Subagent, Branch `erweiterungen/35-haupt-faehigkeiten-ueber-den-host`, Basis `3f9c81831`): Plan umgesetzt, Kriterien nicht abgehakt.

- **Katalog:** `OFFERED_BY['message-delivery'] = 'any'`; `review-threads` bleibt `core` (Entscheidung 3). Neu `CAPABILITY_SIDES` in `names.ts` (Seiten ohne Schemas, für das Manifest; ein Test hält sie gleich mit dem Katalog), `MethodSpec.writes` (nur `deliver`, `maybe: 'uncertain'`), Typsperre `UserOfferable` und `HostCapabilityName` in `index.ts` (`HostCapabilityName` übersetzt nur, wenn `OFFERED_BY` die Sperre hält), `checkedAnswer` in `checked.ts` (auch von `checkedImpl` genutzt).
- **Manifest:** `crossIssues` prüft je Fähigkeit `userMayOffer` und für jede Seite ihr Bündel (`main`/`renderer`). Fixtures: `gueltig/mit-haupt-faehigkeit.json` (umbenannt aus `ungueltig/faehigkeit-im-haupt.json`), neu `ungueltig/haupt-faehigkeit-ohne-main.json` und `ungueltig/faehigkeit-nur-kern.json` (mit `review-threads`, weil es `trust-exemption` vor 32 nicht gibt).
- **Vertrag und Aufsicht:** Eintrag `extension-host.capability`; `ExtensionHost.callCapability` (wartet auf die Verbindung, solange die Instanz in der Menge bleibt; `not-sent` vor dem Senden, `timeout`/`not-running` danach) und `onParts`.
- **Host:** `src/extension-host/capabilities.ts` (`capabilityAnswers`), angemeldet in `run.ts`; Prüfung mit `checkedImpl(name, 'main', …)`.
- **Hauptprozess:** `src/main/ipc/plugins/host-capabilities.ts` (`hostCapabilities`), verdrahtet in `app/extension-host-parts.ts` (Option `capabilities`, `keyOf` des Laders) und `compose.ts` (eine Zeile).
- **Typenpaket:** `MessageDeliveryOffer` in `api.ts`/`api.d.ts`, `ExtensionModule.capabilities` nennt ihn; Typtest `tests/unit/shared/extension-api/api.test.ts`.
- **Doku:** `docs/erweiterungs-api.md` (Manifest-Tabelle, Abschnitt „Im Haupt-Teil (erweiterungen/35)“, Satz unter „Haupt-Teil im Erweiterungs-Host“), `docs/breaking-changes.md`, `docs/architecture.md`, `docs/howto/neue-kern-erweiterung.md`, `GLOSSARY.md` (**Fähigkeit**), `specs/architektur.md` §1 und §5.

Abweichungen vom Plan:

- **`load-failed` nach dem Senden:** Scheitert im Host der Start der Instanz, antwortet er `load-failed`, und `deliver` gibt `unavailable`, nicht `uncertain`. Das folgt der Liste des Plans (nur `timeout` und `not-running` werden zu `writes.maybe`), denn `deliver` lief sicher nicht. Wörtlich sagt Entscheidung 2 aber „`unavailable` gilt *nur*, wenn der Aufruf den Host nie erreichte“; der Nutzer sollte das bestätigen.
- **Verbindung gewechselt:** Startet der Host neu, während ein Aufruf auf die Verbindung wartet, geht er nicht über die alte hinaus (`not-sent`).
- **Fristen:** Warten auf die Verbindung und Warten auf die Antwort sind je höchstens `HOST_ACTIVATE_MS` (der Plan nennt beides, ohne Reihenfolge). Ein `activate`, das im Host fast die ganze Frist braucht, lässt den ersten Aufruf deshalb als `timeout` enden: `deliver` gibt dann `uncertain` (nicht `unavailable`, wie der Risiko-Absatz des Plans sagt), weil der Aufruf den Host schon erreicht hatte.
- **Gründe nach dem Senden:** Nur `timeout` und `not-running` werden bei `writes` zu `writes.maybe`. Antwortet der Host selbst mit einem Grund, der sicher heißt „die Methode lief nicht“ (Start gescheitert: `load-failed`; Name nicht im Manifest, nur Kern, unbekannte Methode, Bündel ohne Umsetzung: `output: { reason: 'unavailable' }`), ist das `unavailable`. Ein Wurf in `deliver` wird über `checkedImpl` zu `unavailable` (Plan Schritt 4), obwohl die Erweiterung vielleicht schon schrieb.
- **Folge der Anbieter:** `contribution-parts.ts` bekommt keine `order` aus dem Register; Nutzer-Anbieter stehen schon hinter dem Kern (`createCapabilities`: außerhalb der Liste dahinter). Die Stellvertreter melden sich bei jeder Änderung der Menge neu an, in der Folge des Hosts (Nutzerdaten vor Ordnern), je `id` einmal, auch bei zwei Instanzen; so ändert Aus und wieder an die Folge nicht.
- **Warten bei einem Neustart:** `onParts` meldet beim Abgleich zuerst die leere, dann die neue Menge; wer auf die Verbindung wartet, prüft erst nach einer Mikroaufgabe, ob seine Instanz noch dabei ist, und wartet bei einem Neustart weiter.
- **Fakes:** `part`, `fakeHosts` und `supervised` zogen aus `extension-host.test.ts` nach `tests/fakes/extension-host.ts` (dort keine `expect`-Zeile geändert); `callCapability`-Fälle stehen in `extension-host-capability.test.ts`, weil `extension-host.test.ts` an der Grenze von 450 Zeilen stand.
- **Lesende Methode:** Weil heute nur `deliver` für Nutzer offen ist, prüft `host-capabilities.test.ts` den Zweig „nur lesen → `unavailable`“ mit einem eingesetzten Katalog (Option `specs`).

Testregel (gegen `main`, Entscheidung 2026-12-20): Geändert sind nur `expect`-Zeilen, die es auf `main` nicht gibt:

- `tests/unit/shared/capabilities/catalog.test.ts` (neu in diesem Lauf, aus 26): der Fall „wer eine Seite im Hauptprozess hat, bieten bis erweiterungen/35 nur Kern-Erweiterungen an“ (`for … expect(OFFERED_BY[spec.name]).toBe('core')`, `expect(userMayOffer('message-delivery')).toBe(false)`) wird „jede Fähigkeit mit synchroner Haupt-Methode ist core; nur message-delivery ist als Haupt-Fähigkeit offen“. Grund: Kriterium 3.
- `tests/unit/shared/extension-api/manifest.test.ts`: der Teil zu `faehigkeit-im-haupt.json` (aus 26, auf `main` nicht vorhanden) fällt; die Fixture ist jetzt gültig (`mit-haupt-faehigkeit.json`), neuer Fall für Kriterium 1 und 3.
- `tests/unit/shared/plugins/manifest-to-plugin.test.ts` und `register.test.ts` (neu in diesem Lauf, aus 25/26): die Probe für „nur Kern“ nimmt `review-threads` statt `message-delivery` (je eine `expect`-Zeile bzw. der Titel). Grund: `message-delivery` ist jetzt offen; neuer Fall in `register.test.ts`, dass eine Nutzer-Erweiterung mit `message-delivery` eingetragen wird.

Prüfungen (`MINIMAP_TEST_WORKERS=2` bzw. 4):

- Typprüfungen `tsconfig.node.json`, `tsconfig.web.json` (vue-tsc), `tests/e2e/tsconfig.e2e.json`: grün.
- Unit `node`/`node-io`/`renderer-node` über `tests/unit/main/ipc/plugins`, `main/app`, `shared`, `extension-host`, die Rundläufe unter `main/ipc`, `contract-clients`, `renderer/src/extensions`, Stores `capabilities` und `plugin-register`, `use-agent-defaults`, `use-plugin-states`: 4673 grün, 1 rot, das bekannte `extension-trust.test.ts` (EPERM beim Symlink unter Windows, wie in 19 und 26).
- Lint `typenpaket` (nach `MINIMAP_API_TYPES=write`), `zone-der-erweiterungen`, `ergebnisformen`, `erweiterungs-host`: grün. `feste-texte`: rot mit denselben 8 Funden wie auf der Basis (`core-activation.ts`, `core-context.ts`, `define.ts`), kein neuer.
- oxlint und ESLint auf den geänderten Dateien: ohne Befund bis auf `max-lines` in `src/main/app/compose.ts` (401 Codezeilen); die Datei hat schon auf der Basis `3f9c81831` 401, 35 ändert dort nur eine Zeile.
- `npm run quality:change -- --base 3f9c81831`: ohne Befund (dead code 0, Komplexität 0, Duplikate 0), nachdem `answer` im Host geteilt wurde.
- Testregel: `git diff 3f9c81831 -U0 -- tests | grep -E '^-[^-].*\bexpect\('` nennt nur die vier Zeilen oben, keine davon steht auf `main`.
- `npm run probe:remove -- worktrees` und `-- system-monitor`: grün.

Nicht geprüft: `npm run check`, E2E (keine Journey geändert), `dom`-Tests, die App im Betrieb mit einer echten Nutzer-Erweiterung.

2026-12-20 (Review-Runde 1, Subagent): Befunde P1 bis P3 eingearbeitet; Kriterien weiter nicht abgehakt. Den Wortlaut von Entscheidung 2 und Kriterium 5 (`load-failed`) klärt der Nutzer; unverändert.

- **P1, Scheitern nach dem Start des Codes:** Für jede Methode mit `writes` ist ein synchroner Wurf, ein abgelehntes Promise und eine ungültige Antwort `writes.maybe` (`deliver`: `uncertain`, im Workflow `unknown`), allgemein in `checkedMethod` (`src/shared/capabilities/checked.ts`, gilt damit auch im Host und im Fenster) und in `checkedAnswer` (Hauptprozess prüft die Antwort des Hosts noch einmal). `unavailable` bleibt für ungültige Eingabe, fehlende Methode, ausdrückliches `{ reason: 'unavailable' }`, Abweisungen des Hosts vor dem Code und `load-failed`. Damit ist die Abweichung oben „Ein Wurf in `deliver` wird über `checkedImpl` zu `unavailable` (Plan Schritt 4)“ überholt.
- **P2, Folge:** Ein Stellvertreter je Fähigkeit (nicht mehr je `id`), angemeldet unter der ersten anbietenden Erweiterung; je Aufruf wählt er die erste `id` in der Folge des Registers (`order`, aus `UserExtensions.readyManifests`: Nutzerdaten, dann Ordner, wie im Fenster), die für `environment` eine laufende Instanz hat. Nicht mehr die Startfolge des Hosts (`hostOrder`, nach `uses`). Damit ist die Abweichung oben „Folge der Anbieter … in der Folge des Hosts“ überholt. Das trägt nur Fähigkeiten mit der Regel „ein Anbieter“ (heute die einzige offene, `message-delivery`).
- **P2, `compose.ts`:** Die Optionen des Hosts gehen über `hostOf(parts, quit, needs)` in `app/extension-host-parts.ts`; `compose.ts` hat 400 Codezeilen, ESLint grün. Die Variable heißt dort `hosted` (vorher `hostProcess`), damit die Zeile unter 120 Zeichen bleibt.
- **P3:** Doku nennt den hängenden Start (`uncertain` nach `HOST_ACTIVATE_MS`) und die Gesamtzeit von höchstens 2 × `HOST_ACTIVATE_MS`. Kommentar zu `partsChanged` berichtigt: Abgleich (`apply`: `stop`, gleich `start`) wartet weiter, nach `lost` ist die Menge bis zum neuen Lesen leer, also `not-sent`. Wirft `send` am Port, ist das `not-sent` (bei `call` `not-running`), ohne die Frist abzuwarten. `checkedImpl` ruft Methoden mit `this` = Objekt des Anbieters. Kommentar zu `CAPABILITY_SIDES`: ein Test hält sie gleich, kein Typ.

- **Folge im Ordner:** `UserExtensions.readyManifests` nennt die Erweiterungen eines Ordners jetzt in der Folge der Liste (`present`), wie das Fenster sie einträgt; vorher in der Folge, in der die Lesungen fertig wurden.
- **Abgeschaltet während des Aufrufs:** Liefert der Host den Teil als `disposed`, antwortet er selbst `unavailable` statt `not-running` (die Methode lief nicht). Das gilt nur für diese Antwort des Hosts: Endet die Sitzung des Hosts, während ein gesendeter Aufruf offen ist (Abbau, Absturz, Neustart), beendet die Aufsicht ihn im Hauptprozess weiter mit `not-running`, und `deliver` gibt `uncertain`.

Testregel (geänderte `expect`-Zeilen nur in Dateien, die neu in diesem Lauf sind; `tests/unit/main/app/workflow-actors.test.ts` steht auf `main`, dort bekommt nur die Hilfe `userDelivery` die Option `order`, keine `expect`-Zeile ändert sich):

- `tests/unit/shared/capabilities/checked.test.ts`: im Fall „asynchron …“ wird `expect(await rejected?.deliver(message)).toEqual({ reason: 'unavailable' })` zu `uncertain`; in `checkedAnswer` wird die Schleife über ungültige Antworten von `unavailable` zu `uncertain` (Titel angepasst). Grund: P1. Neu: lesende Methode bleibt `unavailable`, synchroner Wurf und ungültige Antwort, `this`.
- `tests/unit/extension-host/capabilities.test.ts`: im Fall „ungültige Eingabe …“ werden die zwei Zeilen zu ungültiger Antwort und Wurf von `unavailable` zu `uncertain`. Grund: P1. Im Fall „scheitert der Start …“ wird `reply: { reason: 'not-running' }` zu `reply: { output: { reason: 'unavailable' } }`. Grund: abgeschaltet, bevor die Methode lief.
- `tests/unit/main/ipc/plugins/host-capabilities.test.ts`: im Fall „eine ungültige Antwort …“ wird `expect(await sent).toEqual({ reason: 'unavailable' })` zu `uncertain`. Grund: P1. `setup` bekommt `order`; neu: zwei Nutzer-Anbieter mit `uses`, zwei Ordner mit je eigenem Anbieter.
- `tests/unit/main/ipc/extension-host-round-trip.test.ts`: die ungültige Antwort aus dem Bündel ist `uncertain` statt `unavailable`. Grund: P1. `hostCapabilities` bekommt `order`.
- `tests/unit/main/ipc/plugins/extension-host-capability.test.ts`: nur neue Fälle (Neustart während des Wartens, Verbindung gewechselt bei bleibender Instanz, Wurf beim Senden). Ohne `to !== connection` fällt der Fall „Verbindung gewechselt“ (gegengeprüft).

Prüfungen Runde 1 (`MINIMAP_TEST_WORKERS=2`):

- Typprüfungen: `tsconfig.node.json` grün (nach der letzten Änderung erneut), `tsconfig.web.json` (vue-tsc) und E2E grün.
- Unit `node`/`node-io`/`renderer-node`/`dom` über `tests/unit/shared`, `main/ipc/plugins`, `main/app`, `main/workflow(s)`, `extension-host`, `renderer/src/extensions`, Stores `capabilities`, `plugin-register`, `user-extensions`, Rundlauf: grün bis auf das bekannte `extension-trust.test.ts` (EPERM beim Symlink unter Windows; ein zweiter Fall dort lief unter Last in den Timeout und ist allein grün).
- Lint `ergebnisformen`, `erweiterungs-host` grün; `feste-texte` rot mit denselben 8 Funden wie auf der Basis.
- oxlint und ESLint auf den geänderten Dateien ohne Befund, auch `src/main/app/compose.ts` (400 Codezeilen).
- `npm run quality:change -- --base 3f9c81831`: ohne Befund.
- `npm run probe:remove -- worktrees`: grün.

2026-12-20 (Review-Runde 2, Subagent): Nacharbeit, Kriterien weiter nicht abgehakt.

- **Folge von `readyManifests` geprüft:** neuer Fall in `tests/unit/main/ipc/plugins/user-extensions.test.ts` (Temp-Ordner, Nutzerdaten `nutzer`, Ordner `aa` und `bb`; das Lesen des Inhalts von `aa` wartet, bis `bb` gelesen ist): `readyManifests()` nennt `nutzer`, `aa`, `bb` wie die Liste. Ohne die Folge über `present` fällt er (gegengeprüft: `nutzer`, `bb`, `aa`).
- **`order` aus `readyManifests`:** neuer Fall in `tests/unit/main/app/extension-host-parts.test.ts`; dort wurde `readyManifests` in der Hilfe `built` zu `vi.fn` (gleicher Rückgabewert, keine `expect`-Zeile geändert; die Datei steht auf `main`). Mit `order: () => []` fällt er (gegengeprüft).
- **Geschlossene Verbindung:** `callCapability` sendet nicht an eine Verbindung, die `isClosed()` meldet, sondern gibt `not-sent`; neuer Fall in `extension-host-capability.test.ts` (ohne die Abfrage fällt er nach der Frist).
- Testregel: keine `expect`-Zeile geändert oder entfernt.

2026-12-20: Entscheidung des Nutzers zur offenen Frage „`load-failed` nach dem Senden“ (Abweichungen der Umsetzung oben). Entscheidung 2 und Kriterium 5 sind im Wortlaut ergänzt: `unavailable` gilt nur, wenn der Aufruf den Host nie erreichte oder der Host meldet, dass der Code der Methode sicher nicht lief (z. B. `load-failed`, Teil vor dem Aufruf abgeschaltet). Damit ist die Umsetzung bestätigt:
- `load-failed` und ein vor dem Aufruf abgeschalteter Teil (`disposed`) → `unavailable`;
- endet die Sitzung des Hosts, während ein Aufruf offen ist → `uncertain`.

Kriterien nicht abgehakt, `stage` unverändert.

2026-12-21 (Abhaken, PR #289): Alle Kriterien angehakt, CI-Lauf 50871030690 (Commit `fa5c27469`, Versuch 2: Unit-Tests 3/3 nach Timeout in `native-office.test.ts` neu und grün; „CI grün“ grün), Jobs „Unit-Tests (Linux, 1/3–3/3)“, „Coverage und fallow“, „Schnellprüfung“, „Plattform-Tests (windows)“ grün.
- 1: `tests/unit/shared/extension-api/manifest.test.ts`, Fall „Haupt-Fähigkeiten (erweiterungen/35)“ (`gueltig/mit-haupt-faehigkeit.json` gilt, `haupt-faehigkeit-ohne-main.json` mit Pfad `capabilities`).
- 2: `tests/unit/main/ipc/plugins/host-capabilities.test.ts`, Fall „die Probe bote stellt zu“ (Workflow über `capabilities.get` bis zum Fake-Host).
- 3: `OFFERED_BY['review-threads'] = 'core'` in `src/shared/capabilities/names.ts`; `catalog.test.ts` (`userMayOffer('review-threads')` false), `manifest.test.ts` (`faehigkeit-nur-kern.json` → `invalid-manifest`, `capabilities`).
- 4: `tests/unit/shared/capabilities/checked.test.ts`, `tests/unit/extension-host/capabilities.test.ts` (Host-Seite), `host-capabilities.test.ts` (ungültige Antwort → `uncertain`, kein Wurf), `tests/unit/main/ipc/extension-host-round-trip.test.ts`.
- 5: `host-capabilities.test.ts` (nie gesendet → `unavailable`, `load-failed` → `unavailable`, Frist/Absturz nach dem Senden → `uncertain`, nur lesend → `unavailable`) und `extension-host-capability.test.ts` (`not-sent` vor, `timeout`/`not-running` nach dem Senden).
- 6: `docs/erweiterungs-api.md` (Abschnitt „Im Haupt-Teil (erweiterungen/35)“) und `docs/breaking-changes.md` („Haupt-Fähigkeiten über den Erweiterungs-Host“) nennen den Weg.
Nicht geprüft bleibt die App im Betrieb mit einer echten Nutzer-Erweiterung. `stage: verify`.
