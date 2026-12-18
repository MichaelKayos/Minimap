# 51: Modelle erstellen und versionssicher bearbeiten

**What to build:** Ermögliche Modellstart, geprüften JSON-Import, Editor für Elemente, Beziehungen und Ansichten, Ableitung von Sichten und Vorschlagsprüfung.

**Type:** task

**Blocked by:** 17, 50

**Status:** needs-triage

Plan: [E10](../specs/entscheidungen.md) · [Zielbild](../specs/gestaltung-c4.md) · [MCP-Kurzformat](../specs/mcp/README.md) · [Auftrag 51](../specs/uebergabe.md#auftrag-51) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Umfang und Prüfung

Änderungen betreffen eine geprüfte Modellkopie. Der Bearbeitungsschritt benötigt keinen Zugriff auf eine echte Session. Referenz mit `node .scratch/agent-driven-interactions/specs/mcp/quick.mjs architecture`. Das Beispiel ist eine Prüfhilfe, keine Laufzeitabhängigkeit.

## Abnahmekriterien

- [ ] Ein Test erzeugt Person, System, zwei Container, eine Verbindung und eine neue Sicht. Die Reihenfolge eines Ablaufs lässt sich ändern.
- [ ] Eine Umbenennung wirkt in allen referenzierenden Sichten. Ungültige Löschung und veraltete baseVersion werden mit sichtbarem Grund abgewiesen.
- [ ] Vorschlag mit betroffenen Sichten prüfen, bearbeiten, ablehnen oder übernehmen. Versionsvergleich und Wiederherstellung bewahren frühere Stände.
- [ ] Die Anlage einer Sicht aus vorhandenen Elementen und die Übernahme eines simulierten Patches sind bei Versionskonflikt atomar. Eine alte Antwort kann die neue Fassung nicht überschreiben.

## Comments
