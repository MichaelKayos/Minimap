# 56: Ausfallstrategien lokal durchspielen

**What to build:** Berechne eine Zeitachse aus Versuchsdauer, Wiederholungsanzahl und Pause. Erlaube Abbruch oder lokale Kopie als Alternative.

**Type:** task

**Blocked by:** 11, 42

**Status:** needs-triage

Plan: [E11, Q85](../specs/entscheidungen.md) · [Fachregeln](../specs/komponenten.md) · [Auftrag 56](../specs/uebergabe.md#auftrag-56) · [Prüfwege](../prototype/auswahlseiten/index.html#failure) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Umfang und Prüfung

Referenz mit `node .scratch/agent-driven-interactions/specs/mcp/quick.mjs failure` aus dem Projektordner. Die Produktprüfung nutzt lokale Fixtures und Test-Provider. Keine Importe aus .scratch im Produktcode. Registriere den Typ mit Eingabeschema, Antwortvertrag und Fehlerfällen für get_docs.

## Abnahmekriterien

- [ ] Bei 800 ms Versuchsdauer, 250 ms Pause und Wiederherstellung ab 2.100 ms startet Versuch drei nach exakt 2.100 ms und endet nach 2.900 ms erfolgreich.
- [ ] Tests prüfen den Grenzwert unmittelbar vor Erholung, leere Versuchsfolgen und ungültige Wartewerte mit synthetischen Daten.
- [ ] Wechsel auf Abbruch oder lokale Kopie entfernt retries und pauseMs aus der Antwort. Keine echte Wartezeit, Netzverbindung oder Störung eines Dienstes.

## Comments
