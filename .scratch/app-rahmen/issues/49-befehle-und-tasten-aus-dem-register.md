# 49: Befehle ausführen und Tasten aus dem Register

**What to build:** Befehle ausführen und Tasten aus dem Register.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 4.1, Größe L, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Ausblick 3.1; Review 6, 8.2, 4. **Was:** `execute(id, context)` und eine Tabelle von Handlern je Gruppe; Menüs und Kürzel rufen dasselbe. `enabled(state)` bleibt von `run` getrennt. `matches(event, keys, host)` in `shared`, eine Schreibweise mit `Mod`. `src/shared/menu-keys.ts` geht im Register auf (`src/shared/commands.ts`, `src/shared/app-menu-commands.ts`). `useKeys(owner, { … })` löst über das Register auf. Ein Befehl nennt seinen Abschnitt (`section`) statt `separated`. Für Befehle des App-Menüs nennt das Register das Ereignis ans Fenster; `src/main/menu/menu.ts` ordnet nichts mehr einzeln zu. Im Kopf des Registers steht: IDs sind stabil. Einträge, die niemand liest (`board-new-bug`), entfallen oder werden genutzt. Die drei Popup-Menüs mit handgeschriebenen Einträgen rendern aus dem Register. **Geprüft:** Die Zahl 8 für einen Menübefehl stammt aus dem Review; das Ticket zählt sie zuerst im Rezept nach.

## Abnahmekriterien

- [ ] Ein Test über alle Befehle mit Tasten: Die Taste aus dem Register löst den Handler aus. Kein Handler eines Befehls prüft `event.key` selbst (Lint). Eingabefelder, die eigene Tasten behandeln, sind ausgenommen und in der Regel benannt.
- [ ] Ein Test: Keine zwei Befehle im selben Bereich teilen eine Taste.
- [ ] Ein neuer Menübefehl braucht vier Dateien (im Rezept nachgezählt).
- [ ] E2E `15-tastatur` und `09-diagnose-und-menue` unverändert grün.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 4. Zahlen auf `1d08ee9e` (nach dem Merge der Felder) nachgezählt, siehe Spalte „Nach Welle 3“ der Messlatte.
