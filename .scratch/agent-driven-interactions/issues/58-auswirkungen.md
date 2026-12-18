# 58: Änderungsfolgen und Testumfang auswählen

**What to build:** Ermittle direkte und indirekte Verbraucher aus einem gerichteten Abhängigkeitsmodell und lasse den Nutzer Prüfbereiche auswählen.

**Type:** task

**Blocked by:** 42, 50

**Status:** needs-triage

Plan: [E11, Q85](../specs/entscheidungen.md) · [Fachregeln](../specs/komponenten.md) · [Auftrag 58](../specs/uebergabe.md#auftrag-58) · [Prüfwege](../prototype/auswahlseiten/index.html#impact) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Umfang und Prüfung

Referenz mit `node .scratch/agent-driven-interactions/specs/mcp/quick.mjs impact` aus dem Projektordner. Die Produktprüfung nutzt lokale Fixtures und Test-Provider. Keine Importe aus .scratch im Produktcode. Registriere den Typ mit Eingabeschema, Antwortvertrag und Fehlerfällen für get_docs.

## Abnahmekriterien

- [ ] Breitensuche über eingehende uses-Kanten endet bei Zyklen. Mehrere Pfade zeigen die kürzeste Distanz. Fehlende Referenzen werden abgewiesen.
- [ ] Wechsel vom Parser zum Dashboard entfernt nicht erreichbare Bereiche aus Ergebnis und Vorschau. Die Übermittlung benötigt mindestens eine gültige Auswahl.
- [ ] Die Ausgabe trennt potenzielle Auswirkungen von bestätigten Fehlern. rootId und testIds starten keine Tests.

## Comments
