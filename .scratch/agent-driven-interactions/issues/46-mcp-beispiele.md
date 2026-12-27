---
stage: verify
---

# 46: Komponenten über MCP auffindbar machen

**What to build:** Vervollständige die Typauskunft und die gezielte Hilfe für die elf Kurzformate. Prüfe den vollständigen Rückweg über den lokalen Test-Provider, die bereits implementierten Fachansichten, den Composer und den Terminal-Link.

**Type:** task

**Blocked by:** 14, 15, 29, 30, 34, 43, 44, 45

**Status:** needs-triage

Plan: [Q43, Q68, Q70, E4–5, E7–8, Q84](../specs/entscheidungen.md) · [MCP-Kurzformat](../specs/mcp/README.md) · [Clickdummy](../prototype/auswahlseiten/README.md#alltagskomponenten-ausprobieren) · [Auftrag 46](../specs/uebergabe.md#auftrag-46) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Umfang und Prüfung

Verwende die vorhandenen Komponenten. Dieses Ticket ergänzt die Zuordnung und die Tests. Die elf Standardvorlagen aus 13 und die elf Kurzformate sind getrennte Mengen.

Beispielaufruf aus dem Projektordner mit `node .scratch/agent-driven-interactions/specs/mcp/quick.mjs all`. Die Beispiele ergänzen die Produkt- und Negativtests.

## Abnahmekriterien

- [ ] get_capabilities nennt nur registrierte und in der Session verfügbare Typen. get_docs mit quick/<type> liefert genau ein Schema, einen kopierbaren Aufruf, die Rückgabe und typische Fehler. Ohne Fähigkeit ist der Textweg verfügbar.
- [x] Ein datengetriebener Vertragstest prüft die elf Basistypen aus quick.mjs all (ohne style und architecture, die in 52 folgen) gegen den tatsächlichen Handler, einschließlich nicht eindeutiger IDs, ungültiger Verzweigungen und unpassender Antworttypen. Bei einer Abweichung scheitert der Test.
- [x] Je ein E2E-Fall zeigt die Auswahl über das Plus-Menü im nativen Chat und über einen gebundenen Terminal-Link. Teilnehmer, ID, Version und Eingabeentwurf bleiben erhalten. Das Öffnen sendet nichts.
- [x] Ein Quiz bleibt bis zur Freigabe privat. Ein Bericht ohne Entscheidungsbedarf bleibt informational. Der schnelle Aufruf für choice braucht keinen vorangehenden Katalogabruf und erzeugt bei Wiederholung keine zweite Seite.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: 4 Quiz privat bis Freigabe (`tests/unit/main/interaction-frame/quiz-share.test.ts:90`), Bericht informational und choice ohne Katalogabruf und ohne zweite Seite (`tests/unit/main/interaction-mcp/quick-docs.test.ts:85`, `:91-98`). Offen: 1 get_capabilities liefert den festen Umfang `V1_SCOPE` (`src/main/interaction-mcp/stored-controller.ts:37-42`), nicht die in der Session verfügbaren Typen; kein Test mit zwei Sessions (get_docs quick/<type> und Textweg sind belegt: `tests/unit/shared/interactions/docs/quick-contract.test.ts:214`, `tests/unit/renderer/src/components/sessions/NativeChat.interactions.test.ts:134`). 2 Der datengetriebene Test läuft gegen den echten Handler, aber über Kopien unter `fixtures/agent-driven-interactions/quick/contract.json`, nicht über `quick.mjs all`; eine Abweichung zwischen beiden fällt nicht auf (Befund 46/2). 3 Plus-Menü im nativen Chat belegt (`tests/e2e/jobs/03-mit-einer-session-arbeiten/interaktiv-darstellen.e2e.mjs:54-95`, 743b32033); der Terminal-Link-Fall (`links-aus-der-ausgabe-oeffnen.e2e.mjs:160-209`) prüft nur ID und Rückweg, nicht Version, Session, Eingabeentwurf und dass nichts gesendet wird (Befund A2, Rest offen). Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.

- 2026-12-21, Nachtrag: Kriterium 2 erfüllt (der Test startet `quick.mjs all` und prüft die elf Basistypen gegen den echten Handler: Beispiel angenommen, nicht eindeutige IDs, ungültige Verzweigungen und Antworten anderer Typen abgewiesen, Rückgabefelder gleich get_docs: `tests/unit/shared/interactions/docs/quick-all.test.ts:95`).

- 2026-12-21, Nachtrag: Kriterium 3 erfüllt (Terminal-Link: Entwurf im Terminal ohne Enter, Klick zeigt die Frage dieser Session in Version 1, nichts an Terminal oder Browser gesendet, der Entwurf geht danach weiter: `tests/e2e/jobs/03-mit-einer-session-arbeiten/links-aus-der-ausgabe-oeffnen.e2e.mjs:206`; Plus-Menü wie in der Übergabe belegt).

- 2026-12-21, Nachtrag: Kriterium 1 weiter offen, Produktfrage: Was einen registrierten Typ in einer Session unverfügbar macht, legen die Specs nicht fest. Heute nennt get_capabilities für jede Session denselben Umfang; Kandidaten wären `component` ohne eigene Definition in der Umgebung (component-uses.ts nennt ihn bewusst trotzdem) oder eine Provider- bzw. Anzeigefähigkeit (vertrag.md). Terminal-Sessions dürfen dabei nicht eingeschränkt werden.
