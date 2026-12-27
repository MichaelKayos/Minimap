---
stage: verify
---

# 24: Kern-Erweiterungen tragen Operationen zur Agenten-API bei

**What to build:** Eine Kern-Erweiterung erklärt Operationen in `definePlugin` und gibt ihre Handler im Haupt-Teil; der Katalog ist die Vereinigung aus Kern und Erweiterungen, und `tools/list` des Servers `minimap` nennt sie nur, solange die Erweiterung für den Ordner des Aufrufers an ist ([ADR 0047](../../../docs/adr/0047-ein-server-minimap-fuer-agenten-api-und-interaktionen.md)).

**Type:** task

**Status:** ready-for-agent

Baut auf #280 (`feature/agenten-zugriff`) auf, als Folgearbeit nach dessen Merge. Vorbild: Ereignisse je Erweiterung nach [ADR 0033](../../../docs/adr/0033-ereignisse-gehoeren-ihrer-erweiterung.md) (`definePlugin` → `events`, `eventOwner`). Offene Frage 4 der ADR (Grund für einen Aufruf bei ausgeschalteter Erweiterung) vor dem Bau klären.

## Abnahmekriterien

- [x] `definePlugin` nimmt Operationen (mit `defineOperation`, Kennung `<id der Erweiterung>.<verb>`); der Katalog vereinigt sie mit `AGENT_OPERATIONS`, eine doppelte Kennung scheitert beim Übersetzen oder im Test des Registers.
  - Prüfung: standard · Unit-Test des Katalogs mit einer Erweiterung im Test · manual
  - Beleg: test · `contributed-catalog.test.ts` mit einer Probe-Erweiterung: vereinigter Katalog, doppelte Kennung wirft beim Laden, fremde Kennung scheitert beim Übersetzen: bestanden · 268023331
- [x] Fehlt der Handler einer beigetragenen Operation, scheitert das Übersetzen wie bei Operationen des Kerns (`OperationHandlers`).
  - Prüfung: standard · Typtest · manual
  - Beleg: test · Typtest in `contributed-operations.test.ts` (`@ts-expect-error` ohne `operations` und ohne den Handler), `npm run typecheck`: bestanden · 268023331
- [x] `tools/list` des Servers `minimap` und die Hilfe der CLI hängen vom Aufrufer ab: Operationen einer Erweiterung fehlen, wenn sie global aus ist oder für die Umgebung des Aufrufers aus (Wahl je Ordner, bei `interactions` nach Q75, Q92); ein Aufruf antwortet dann mit dem in der ADR entschiedenen Grund, sein Handler läuft nicht.
  - Prüfung: standard · Test: Erweiterung an, aus global, aus nur für einen Ordner · manual
  - Beleg: test · `contributed-operations.test.ts`: an, global aus, aus nur für einen Ordner, über Tor, HTTP, Tür und Hilfe der CLI: bestanden; ohne die Wahl je Ordner 2 Fälle rot. Die Wahl je Ordner ist mit der Probe belegt, `interactions` schließt 26 an · 268023331
- [x] Ein Schalter mitten in der Session wirkt beim nächsten Aufruf; mit `list_changed` (falls 23 es belegt) meldet der Server die neue Liste.
  - Prüfung: standard · Test mit Fake-Erweiterung · manual
  - Beleg: test · `contributed-operations.test.ts`: Schalter wirkt beim nächsten Aufruf, `tools/list_changed` über HTTP und stdio mit dem Client des SDK; `agent-api-parts.test.ts` durch Überwachung und Schalter: bestanden · 268023331
- [x] Eine Operation nennt ihre eigenen Gründe mit Klasse (fehlt, Konflikt, sonst); Exit-Codes, Wörter und die Gründe der Überwachung (`src/shared/mcp/monitor.ts:29-41`, heute von Hand gepflegt) leiten sich daraus ab, eine Worttabelle für CLI und MCP-Einstellungen.
  - Prüfung: standard · Unit-Test: der Grund einer Erweiterung steht in der Überwachung nicht als `tool-failed` · manual
  - Beleg: test · `agent-api-parts.test.ts` (`probe-gone` in der Überwachung, nicht `tool-failed`), `contributed-catalog.test.ts` (Exitcode, Wort in beiden Sprachen): bestanden · 268023331
- [x] Rezepte `docs/howto/neue-operation-der-agenten-api.md` und `docs/howto/neue-kern-erweiterung.md` nennen den Weg; `docs/architecture.md` beschreibt den vereinigten Katalog.
  - Prüfung: review · Inhalt mit dem Code vergleichen · manual
  - Beleg: review · beide Rezepte, `docs/architecture.md` und Nachtrag zu ADR 0024 mit dem Code verglichen · 268023331

## Comments

2026-12-23: Kriterium zu den Gründen aus der Architekturprüfung ergänzt.

2026-12-24 (Umsetzung, Claude): Gebaut in 8b3516430 und 268023331. Lokal belegt; CI und E2E stehen noch aus.

- `tools/list_changed` nach der Entscheidung vom 24. Dezember 2026 (Nachtrag in ADR 0047). Der stdio-Server hält dafür eine Frage an der Tür offen. Den Neustart des App Servers von Codex baut 27.
- `extension-off` hat die Klasse App (Exitcode 5), wie `server-disabled`.
- Mit der einen Worttabelle heißt es in den MCP-Einstellungen jetzt „Minimap läuft nicht“ und „Server minimap aus“, in der CLI „Operation unbekannt“.
- `npm run quality:static` endet rot an zwei geerbten Befunden in `DiagramStoryView.vue`; `npm run quality:change` nennt keinen neuen.
