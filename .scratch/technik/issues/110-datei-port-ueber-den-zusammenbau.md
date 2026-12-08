# 110: Datei-Port über den Zusammenbau einspritzen

**What to build:** 13 Module importieren das Objekt `environmentFiles` direkt aus `adapters/node-files/text-files`; kein Aufrufer nennt den Typ `EnvironmentFiles`, und `app/compose.ts` verdrahtet ihn nicht. Der Port wird im Zusammenbau erzeugt und übergeben.

**Type:** task

**Blocked by:** 109

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.1. Plan: [Fundament](../specs/fundament.md), Welle 2.

## Entwurf

- `AppParts` in `app/compose.ts` bekommt `files: EnvironmentFiles`; `host-parts.ts` liefert den Node-Adapter, der E2E-Einstieg denselben.
- Die Routen und Funktionen bekommen `files` als Abhängigkeit wie heute `platform` und `cli`.
- Lint: `src/main/adapters/node-files/**` ist nur aus `src/main/app/**` importierbar (Typen überall).
- Die Unit-Tests nutzen einen Fake im Speicher statt `vi.mock` auf den Adapter, wo das den Test kürzer macht.

## Abnahmekriterien

- [ ] Kein Wert-Import aus `adapters/node-files` außerhalb von `src/main/app/` und dem Adapter selbst (Lint mit Test).
- [ ] Ein Unit-Test einer Board-Route läuft gegen einen Fake des Ports ohne Dateisystem.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.1.
