# 59: Komponenten über MCP definieren und versionieren

**What to build:** Erweitere den lokalen Katalog um define_component mit validate und save. Nutze strikte Valibot-Schemas, unveränderliche Versionen und den bestehenden Berechtigungsrahmen.

**Type:** task

**Blocked by:** 13, 23, 42

**Status:** needs-triage

Plan: [E12, Q85](../specs/entscheidungen.md) · [Fachregeln](../specs/komponenten.md) · [Auftrag 59](../specs/uebergabe.md#auftrag-59) · [Prüfwege](../prototype/auswahlseiten/index.html#baukasten) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Umfang und Prüfung

Referenz mit `node .scratch/agent-driven-interactions/specs/mcp/quick.mjs define` aus dem Projektordner. Die Produktprüfung nutzt lokale Fixtures und Test-Provider. Keine Importe aus .scratch im Produktcode. Zusätzlich die Negativfälle aus component-check.mjs prüfen.

## Abnahmekriterien

- [ ] Die Beispieldefinition lässt sich prüfen, speichern und mit gleicher Version idempotent wiederholen. Geänderte Inhalte unter derselben Version liefern conflict. validate hinterlässt keinen Eintrag.
- [ ] Unbekannte Felder, Skripte, Rechte, Antworten, doppelte Feld- oder Options-IDs und Größenüberschreitungen werden vor der Speicherung mit Feldpfad und Regel abgelehnt.
- [ ] Suche und Abruf zeigen nur berechtigte Definitionen mit ID, Herkunft und Version. Projekt- oder Teamveröffentlichung verlangt die Bereinigungsprüfung aus 23. Keine automatischen Schreibrechte.

## Comments
