# 02: Bestehende Features und Markdown-Tickets einlesen

**What to build:** Ein Leser liefert für die geöffnete Umgebung die Features und Karten aus dem Basisordner. Die Regeln stehen in der [Spezifikation](../spec.md) und im [lokalen Tracker](../../../docs/agents/issue-tracker.md). Für den ersten Einstieg gilt `.scratch/`.

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Features mit `spec.md`, `map.md` oder `issues/` und nummerierte Markdown-Tickets erscheinen mit stabilen relativen Pfaden.
- [ ] Bestehende Tickets ohne Frontmatter zeigen Titel, Auftrag, Typ, Status, Abhängigkeiten und Abnahmekriterien. Statuskommentare und abhängige Nummernbereiche aus dem Repo sind geprüft.
- [ ] Frontmatter ergänzt die bestehenden Felder. Ein fehlender oder unbekannter Status wird an die Auffangspalte weitergegeben. Unlesbare Dateien melden ihren Pfad, während lesbare Karten weiter erscheinen.
- [ ] Hinzufügen, Ändern und Entfernen von Dateien wird in der offenen Umgebung neu eingelesen. Pfade außerhalb der Umgebung werden abgewiesen.

## Comments
