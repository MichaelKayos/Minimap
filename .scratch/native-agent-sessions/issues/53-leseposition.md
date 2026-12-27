---
stage: verify
---

# 53: Leseposition und Eingaben im Stream erhalten

**What to build:** Sichere Lesepunkt, Entwurf und Fokus pro Gespräch. Prüfe mit reproduzierbaren Ereignisfolgen und Tastaturtests.

**Type:** task

**Blocked by:** 47, 48, 49

**Status:** needs-triage

Plan: [E4, E6, Q81](../../agent-driven-interactions/specs/entscheidungen.md) · [Auftrag N53](../../agent-driven-interactions/specs/uebergabe.md#chat-53) · [Chat und Composer](../../agent-driven-interactions/specs/chatverlauf.md) · [Abnahme](../../agent-driven-interactions/specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [x] Hochscrollen und Textauswahl bleiben bei langem Stream stabil. Suche und Rückkehr zum neuesten Beitrag sind bedienbar.
- [x] Anzeigepause und Unterbrechung lösen unterschiedliche Aktionen aus. Statusänderungen werden gebündelt und nicht pro Token gemeldet.
- [x] Sessionwechsel und Wiederöffnung ordnen Entwürfe, Treffer und wartende Aktionen richtig zu und senden nichts von selbst.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: K1 `use-native-reading.ts:54-60,177-180`; `use-follow-end.node.test.ts:28`, `NativeChat.reading.test.ts:172,296,316` (Auswahl hält, Rückkehr zum neuesten Beitrag, Trefferzähler stabil im Stream). K2 `use-native-reading.ts:139-155`; `NativeChat.reading.test.ts:108,136,149,191` (Pause ohne interrupt, nur „Unterbrechen“ bricht ab, gebündelte Ansage). K3 `stores/native-reading.ts:312-327`; `NativeChat.reading.test.ts:211,248,275` (Entwurf, Treffer, Absicht und Warteschlange je Session, nichts gesendet). Entscheidung N7: Die Anzeigepause bleibt über einen neuen Lauf hinweg bestehen, bis der Nutzer fortsetzt (Test :124 pinnt das). Leseposition, Fokus und Treffer liegen bewusst nur im Speicher und überstehen keinen Neustart der App. Kein E2E-Test; Belege sind Unit- und Komponententests. Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
