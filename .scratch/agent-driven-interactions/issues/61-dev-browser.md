---
stage: verify
---

# 61: Dev-Browser aus der Session öffnen

**What to build:** Öffne über open_dev_browser die registrierte Studio-Quelle der Session und erhalte die Gesprächsposition.

**Type:** task

**Blocked by:** 20, 34

**Status:** needs-triage

Plan: [Q7, Q12, Q46, E13, Q86](../specs/entscheidungen.md) · [Dev-Browser](../specs/dev-browser.md) · [Auftrag 61](../specs/uebergabe.md#auftrag-61) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Umfang

Nutze die Studio-Quelle aus 20 und den Linkweg aus 34. Der native Composer ist über 20 → 18 → native-agent-sessions/47 abgedeckt. Setze open_dev_browser, dev_status und dev_close um. Die Prüffreigabe und Aktualisierung folgen in 62 und 63.

[Quellen](../../../src/main/studio/sources.ts) · [Studio-MCP](../../../src/shared/studio/studio-mcp.ts) · [BrowserHost](../../../src/main/adapters/electron/browser-host.ts)

## Nachweis

[Quelltests](../../../tests/unit/main/studio/sources.test.ts) · [Sessionstart](../../../tests/unit/main/sessions/new-session.studio-tool.test.ts)

Die bestehenden Tests um die folgenden Fälle erweitern. Nur isolierte Fixtures und Test-Provider verwenden. Der [Referenzlauf](../specs/dev-browser.md#referenzprüfung-und-produktabnahme) veranschaulicht das Verhalten. Der Produktcode importiert nichts aus .scratch.

## Abnahmekriterien

- [x] Ein zweiter Aufruf nutzt dieselbe Instanz. Fremde Session, freie URL und ungeprüfter Pfad werden abgelehnt. Die Quelle stammt aus dem vorhandenen Studio-Register.
- [ ] Der Einstieg ist aus nativem Composer, Terminal und Interaktionsrahmen erreichbar. Kein Agentenaufruf öffnet einen zweiten Schreiber.
- [x] Ein Test weist nach, dass beim Öffnen noch keine Prüffreigabe besteht. Nicht verfügbare Provider zeigen einen Grund.
- [x] Zwei parallele Aufrufe derselben Bindung öffnen genau eine Ansicht. Zwei Sessions mit gleichnamigen Prototypen bleiben getrennt. Ein fehlendes oder mehrdeutiges Ziel liefert einen lokalisierten Grund.
- [x] dev_status enthält weder Nutzereingaben noch Dokumentinhalt. dev_close und Verbindungsende entziehen nur den eigenen Zugriff. Der Nutzerentwurf, Composer mit Anhängen und Leseposition bleiben erhalten.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: 1 `tests/unit/main/studio/dev-browser.test.ts:99`, `:112`, `tests/unit/main/studio/sources.test.ts:64-124`. 3 `dev-browser.test.ts:140`, `DevBrowserEntry.test.ts:63`. 4 `dev-browser.test.ts:123`, `:149`, `:163`, `tests/unit/renderer/src/stores/studio-dev.test.ts:81`. 5 `dev-browser.test.ts:189-278`, `studio-dev.test.ts:30` (Entwurf, Composer mit Anhang, Leseposition; c99d593c3), A7 behoben (`dev-browser.test.ts:251`, `:265`), I10 behoben (`tool-gateway.ts:131-135`, `dev-browser.test.ts:278`); der Lesepositionstest ersetzt `navigate` durch einen Mock. Offen: 2 Einstieg aus Terminal-Kopf und Interaktionsrahmen vorhanden, aus dem nativen Composer nicht; `DevBrowserEntry.vue:36` blendet ihn für native Sessions aus und `DevBrowserEntry.test.ts:54` legt das fest (Plus-Menü laut `specs/dev-browser.md:7` fehlt). Kein zweiter Schreiber ist belegt (`dev-browser.test.ts:301`); A15 behoben (`replaces`, `DevBrowserEntry.test.ts:79`, `:93`). Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
- 2026-12-21, Nachtrag: Kriterium 2 bleibt offen. Der Einstieg im Plus-Menü des nativen Composers wäre baubar (`DevBrowserEntry` mit `composer`, gebaut in 7e68d92de, zurückgenommen), erschiene aber nie: Das Studio ordnet einer nativen Session keinen Prototyp zu (`receivesStudioFeedback` in `src/shared/studio/session-target.ts` schließt `kind: native` aus, `studio.assign` lehnt mit `unsupported-session` ab; „Chat-Zustellung folgt mit Studio 23“). Offene Frage an den Nutzer: Sollen native Sessions Prototypen zugeordnet bekommen (dann 7e68d92de wieder aufnehmen), oder entfällt der native Composer aus diesem Kriterium, wie `uebergabe.md:29` („über 20 und 18 abgedeckt“) nahelegt?
