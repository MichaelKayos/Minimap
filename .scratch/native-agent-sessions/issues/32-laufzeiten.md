---
stage: verify
---

# 32: M11 · Laufzeiten und Protokollfähigkeiten prüfen

**What to build:** Beide Anbieter vor dem Start qualifizieren, ohne den Benutzer an eine einzige CLI-Version zu binden.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Installierte Version und tatsächlich nachgewiesene Fähigkeiten getrennt behandeln. Inkompatible Protokolle erklären, keine Rechte bei einem Upgrade erweitern.
- [x] Anmeldung, Konto, Kontingentfehler und Wiederanbindung mit lokalen Testdaten abdecken. Unterstützte und ungeprüfte Kombinationen dokumentieren.

## Comments

Die Diagnose prüft CLI-Version und Protokollumfang getrennt. Das lokale Modellprotokoll wurde mit den installierten CLIs Codex 0.175.0 und Claude Code 2.1.346, isolierten Testprofilen und simulierten Antworten geprüft. Neuere kompatible 2.x-Versionen von Claude Code mit denselben Optionen erhalten seit dem 15.12.2026 dieselben Freigaben wie 2.1.346; vorher blieben sie auf Lesen beschränkt. Codex ist weiter auf Windows x64 begrenzt. Siehe [Kompatibilität](../../agent-providers/specs/kompatibilitaet.md).

[Bedienung und Grenzen](../specs/laufzeiten-und-arbeitsbereich.md). Keine neue Abnahme mit echtem Abonnement oder installiertem Paket.

Erster Lauf von `npm run check` im Schritt `npm run lint` angehalten. Der Adapter verwendet jetzt die vorhandene Plattformangabe.

```text
src/main/adapters/extensions/resolve.ts
75:16  error  'process.platform' is restricted from being used. process.platform steht nur in src/main/adapters/platform/index.ts. Sonst gilt platform.id bzw. api.host  no-restricted-properties
```

Zweiter Lauf von `npm run check` mit 10 640 bestandenen und 40 übersprungenen Tests. Nach dem Build beanstandete die Qualitätsprüfung die unzureichende Abdeckung der Terminalaktion.

```text
> fallow health
src/renderer/src/stores/right-sidebar.ts:97 createChatShell
1 Funktionen über einer Schwelle, Deckel 0
```

Der zusätzliche Test prüft die tatsächliche Wahl des Ordners über die Stores für Seitenleiste und Shells. Alle neun Tests in `shells.worktree.test.ts` bestanden.

Abschließend bestanden `npm run check` (10 641 Tests bestanden, 40 übersprungen) und `npm run quality:change -- --base ed4e2806a`. Der Bericht enthält unverbindliche CSS-Hinweise. Keine blockierenden Befunde.
