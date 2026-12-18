# 53: Architekturentscheidungen begründen

**What to build:** Zeige Architekturvarianten mit Konsequenzen, Begründung und optionaler Wiedervorlage. Binde den geprüften ADR-Entwurf an das aktuelle Modell.

**Type:** task

**Blocked by:** 38, 42, 49

**Status:** needs-triage

Plan: [E11, Q85](../specs/entscheidungen.md) · [Fachregeln](../specs/komponenten.md) · [Auftrag 53](../specs/uebergabe.md#auftrag-53) · [Prüfwege](../prototype/auswahlseiten/index.html#adr) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Umfang und Prüfung

Referenz mit `node .scratch/agent-driven-interactions/specs/mcp/quick.mjs adr` aus dem Projektordner. Die Produktprüfung nutzt lokale Fixtures und Test-Provider. Keine Importe aus .scratch im Produktcode. Registriere den Typ mit Eingabeschema, Antwortvertrag und Fehlerfällen für get_docs.

## Abnahmekriterien

- [ ] Ohne Alternative oder nichtleere Begründung gibt es keine Abgabe. Eine geänderte Reihenfolge erhält die gewählte ID.
- [ ] Vorschau nennt Nachteil und Modellstand. Der Rückweg liefert optionId, reason und revisit.
- [ ] Abbruch und veraltete Referenz schreiben keine Datei. Nur die separate Übernahme aus 38 darf den ADR im Testprojekt speichern.

## Comments
