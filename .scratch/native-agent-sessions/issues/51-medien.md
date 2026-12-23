---
stage: verify
---

# 51: Medien und Alternativen im Chat anzeigen

**What to build:** Ergänze Ressourcentypen für Bilder, PDF-Seiten, Aufnahmen und Transkripte anhand lokaler Fixtures. Nutze bestehende Renderer, soweit verfügbar.

**Type:** task

**Blocked by:** 46

**Status:** needs-triage

Plan: [E6, Q81](../../agent-driven-interactions/specs/entscheidungen.md) · [Auftrag N51](../../agent-driven-interactions/specs/uebergabe.md#chat-51) · [Chat und Composer](../../agent-driven-interactions/specs/chatverlauf.md) · [Abnahme](../../agent-driven-interactions/specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [x] Quelle und Version bleiben sichtbar. Ein Auszug wird von einem tatsächlich vorliegenden Original unterschieden.
- [x] Ohne Player oder Quelle gibt es einen verständlichen Rückfall. Externe Ressourcen werden nie automatisch geladen.
- [x] Tastatur erreicht Alternativtext, Zeitmarken und verfügbare Vorschau. Ungültige Formate führen zu einem geschlossenen Fehlergrund.

## Comments

**2026-12-21, Übergabe (implement-feature):** Kriterien geprüft, Ticket in der Prüfspalte. Belege: K1 `native-media-view.ts:142-145,165-172`; `NativeBlockMedia.test.ts:45,55` („Original“ erst nach geprüftem Laden, „Auszug · Seite 3 von 12“), `native-media-view.node.test.ts:184,200` („Version unbekannt“). K2 `native-media-view.ts:124-133`, `NativeBlockMedia.vue:244-246`; `NativeBlockMedia.test.ts:30,91` (externe Adresse nur als Text, kein Laden; „Keine Wiedergabe in der App“), `native-media-view.node.test.ts:158` (ohne Quelle). K3 `NativeBlockMedia.vue:247-266`, `NativeMediaCues.vue`; `NativeBlockMedia.test.ts:55,85,91`, `native-media-view.node.test.ts:167,176` (geschlossener Grund „Ungültiges Format“). Grenze: Ohne Knopf (extern, kein Player) erreicht man den Alternativtext nur im Lesemodus, nicht per Tab. Wie bei 91: Medienblöcke kommen nur als `kind: 'block'`, das heute kein Adapter erzeugt; das Ticket verlangt ausdrücklich lokale Fixtures. Endstand auf feature/agent-driven-interactions (9e84d00a5): npm run check — Tests 25473 grün, Typecheck/Lint grün, Einstiegsbudget nach Fix 948945 von 960203 Bytes; npm run quality grün (dead-code, Zyklen, Grenzen, Duplikate, Komplexität/CRAP mit frischer Coverage); E2E fake parallel bis auf Zwischenablage-Fälle grün (Windows-Zwischenablage auf dem Rechner gesperrt, Get-Clipboard scheitert ebenfalls; im Lauf davor grün), Lastfälle einzeln grün, E2E real 32/32.
