# 78: Sperrliste für alte Ergebnisformen; `remoteFailure` über Valibot

**What to build:** Sperrliste für alte Ergebnisformen; remoteFailure über Valibot.

**Type:** task

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 3.6, Größe S, Modell `sonnet`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Effect-Bewertung, Vorschlag A; `docs/architecture.md`, „Fehler und Ergebnisse“. **Was:** Ein Lint-Test listet die exportierten `*Result`-Typen, die nicht dem Muster folgen (Wert oder `{ reason }`, Aktionen `{ ok, … }` oder `{ ok: false, failure }`), mit Namen. Die Liste darf nur schrumpfen: Ein neuer Abweichler lässt den Test scheitern, ein umgebauter muss aus der Liste. `remoteFailure` (`src/shared/failure.ts`) liest die Fehlermeldung mit einem Valibot-Schema (`v.picklist(failureKinds)`) statt mit `typeof`-Prüfungen.

## Abnahmekriterien

- [ ] Der Test nennt die heutigen Abweichler mit Namen (Zahl im Ticket) und scheitert bei einem neuen (Probe).
- [ ] `remoteFailure` ohne Typprüfung von Hand; die vorhandenen Tests von `failure.ts` laufen unverändert grün.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 3.
