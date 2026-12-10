# 169: Electron aus der Hülle in die Adapter; Kontextmenüs über einen Port

**What to build:** Electron aus der Hülle in die Adapter; Kontextmenüs über einen Port.

**Type:** task

**Blocked by:** [technik/168](168-compose-ohne-adapter.md)

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 2.5, Größe L, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 5.2. **Was:** `windows.ts`, `attention-window.ts`, `menu.ts`, `window-state-store.ts` und der Teil von `diagnostics.ts`, der aufzeichnet, ziehen nach `adapters/electron/`. Ein Port `MenuHost.popup(page, einträge) → id` für Kontextmenüs; Funktionen bauen kein `Menu` mehr. `AppShell` bekommt `preferredLanguages()` und `workAreas()`. `MenuActions` und seine Eins-zu-eins-Zuordnung entfallen mit Paket 3.1.

## Abnahmekriterien

- [ ] Keine Datei außerhalb von `adapters/`, `app/` und `ipc/` importiert `electron`, auch nicht als Typ.
- [ ] `eslint-suppressions.json` hat höchstens sechs Einträge; jeder ist im Ticket begründet.
- [ ] Session-Menü und Eintrags-Menü sind Daten; ein Unit-Test prüft sie ohne Electron.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 2.
