# 60: Eigene Komponenten ohne Zusatzcode verwenden

**What to build:** Rendere registrierte Komponenten anhand der Definition. Binde die fünf Feldtypen, Versionsauswahl und Antwortvorschau in Chat, Terminal-Link und Katalog ein.

**Type:** task

**Blocked by:** 46, 59, native-agent-sessions/47

**Status:** needs-triage

Plan: [E12, Q85](../specs/entscheidungen.md) · [Fachregeln](../specs/komponenten.md) · [Auftrag 60](../specs/uebergabe.md#auftrag-60) · [Prüfwege](../prototype/auswahlseiten/index.html#baukasten) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Umfang und Prüfung

Referenz mit `node .scratch/agent-driven-interactions/specs/mcp/quick.mjs component` aus dem Projektordner. Die Produktprüfung nutzt lokale Fixtures und Test-Provider. Keine Importe aus .scratch im Produktcode. Zusätzlich die Negativfälle aus component-check.mjs prüfen.

## Abnahmekriterien

- [ ] Zwei Verwendungen derselben Version mit unterschiedlichen Gegenständen haben getrennte Interaktions-IDs und leere Erstantworten. Die ursprüngliche Fassung bleibt nach einer neuen Version verfügbar.
- [ ] Der Host akzeptiert nur definierte Pflicht- und optionale Felder, gültige Options-IDs und endliche Zahlen. Null bleibt erhalten. Unbekannte Werte, Entwürfe und Rechte werden nicht übertragen.
- [ ] Ein E2E-Test reicht von define_component bis zum bestätigten Ereignis. Ein weiterer prüft Abbruch und Wiederaufnahme nach Neustart ohne automatischen Versand. Aktive Typen werden ausschließlich bei verfügbarer Implementierung angeboten.

## Comments
