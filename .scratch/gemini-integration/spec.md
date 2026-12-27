---
title: "Gemini Integration"
description: "Ich möchte künftig in minimap nicht mehr nur claude nutzen können sondern auch Antigravity CLI. Es werden perspektivisch noch weitere integrationen kommen"
epic: "early-access-release"
---

# Gemini Integration

## Ziel

Minimap soll sich von einer rein Claude-spezifischen Anwendung zu einer AI-Anbieter-agnostischen Anwendung entwickeln, in die schrittweise weitere Anbieter integriert werden können.

Als erster Schritt soll **Antigravity CLI** (Anbieter „Gemini“) als Alternative zu Claude in Minimap nutzbar sein: Überall, wo heute ausschließlich eine Claude-Session gestartet werden kann (und bislang nur Modell usw. wählbar sind), soll künftig auch der Anbieter auswählbar sein.

## Nutzer

Alle Minimap-Nutzer — unabhängig davon, ob sie Claude Code und Antigravity CLI parallel im selben Ordner nutzen oder nur einen der beiden Anbieter installiert haben. Für Anmeldung (Login) und eine passende Lizenz ist jeweils der Nutzer selbst verantwortlich, analog zu Claude Code.

## Umfang

Alle drei Bereiche sind Teil dieses Features:

1. **Interaktive Sessions**: Überall, wo heute eine Session gestartet werden kann (Dialog „Neue Session“, Board/Tickets/Features/Epics, Datei-Explorer, Worktrees, Einrichtungs-Session), ist der Anbieter (Claude oder Gemini via Antigravity CLI) samt anbieterspezifischer Optionen (z. B. Modell, Modus) wählbar. Antigravity-Sessions erscheinen im Session-Baum und -Raster, lassen sich im Terminal bedienen, fortsetzen, in der Leseansicht/Verlauf ansehen, zeigen ihren Status als Wort und lassen sich mit Tickets/Features verknüpfen.
2. **Agent-Inbox / Autopilot**: Turn-basierte Hintergrund-Läufe unterstützen neben Claude auch Antigravity CLI über das gemeinsame `AgentProvider`-Modell.
3. **Konfiguration & Vorlagen**: Standard-Anbieter konfigurierbar, Anbieter/Modell in Session-Vorlagen hinterlegbar, und die bisherige Claude-Verfügbarkeitsprüfung wird anbieteragnostisch (kein Zwang mehr, dass Claude installiert sein muss, wenn ein anderer Anbieter verfügbar ist).

## Grenzen und Nicht-Ziele

- **Zurückhaltend gegenüber `agy`**: Minimap verändert weder die globale noch die projektweite `agy`-Konfiguration (`~/.gemini/antigravity-cli/settings.json`) und installiert keine Hooks oder Plugins in `agy`. Start-Optionen werden ausschließlich pro Aufruf über CLI-Flags übergeben; Verlauf und Status werden passiv gelesen.
- **Kein Live-Übernehmen fremder `agy`-Sessions**: Antigravity-Sessions laufen direkt im Minimap-Terminal (PTY). Bestehende, beendete Unterhaltungen werden erkannt und können über `agy --resume` fortgesetzt werden. Ein Workaround zum Übernehmen noch laufender fremder Terminal-Sessions (im Hintergrund beenden und direkt fortsetzen) ist **nicht** Teil dieses Features und wird als separate Idee außerhalb dieses Features erforscht.
- **Kein Remote-Agent / ACP / MCP-Verwaltung**: `agy`-Funktionen wie Remote-Agent, ACP-Server oder die Verwaltung von MCP-Servern/Plugins werden nicht aus Minimap heraus gesteuert.

## Entscheidungen zu Oberfläche und Bedienung

Abgenommen am Clickdummy ([clickdummy.html](prototype/gemini-integration/clickdummy.html)):

- **Anbietername**: In der Oberfläche heißt der Anbieter **„Gemini“** (nicht „Antigravity“). Die CLI (`agy`) wird nur dort genannt, wo technische Hinweise nötig sind (z. B. CLI-Status, Login-Hinweis `agy login`).
- **Erkennbarkeit**: Im Session-Baum (Seitenleiste) genügt das kompakte **Anbieter-Icon**; im Raster (Kacheln) und in den Details erscheint das **Anbieter-Badge mit Wort** („Claude“ / „Gemini“), bewusst in neutralem Ton (Status-Farben bleiben allein dem Session-Status vorbehalten).
- **Start-Dialog & Optionen**: Überall, wo eine Session gestartet wird, gibt es eine Anbieter-Auswahl (Segment-Auswahl mit Verfügbarkeits-Hinweis). Die Start-Optionen passen sich dem gewählten Anbieter an — für Gemini: Modell (`--model`), Modus (`--mode`: `auto`, `accept-edits`, `plan`) und Aufwand (`--effort`). Bei Ticket-Vorgabe stehen Anbieter und Optionen in der eingeklappten Zusammenfassungszeile und lassen sich aufklappen.
- **Standard-Anbieter & Verfügbarkeit**: Ein globaler Standard-Anbieter ist in den App-Einstellungen wählbar. Die Startprüfung zeigt den Status aller Anbieter an; Minimap bleibt voll nutzbar, sobald mindestens ein Anbieter bereit ist (kein Zwang mehr auf Claude Code).
- **Session-Vorlagen & Agent-Inbox**: Vorlagen unter `.minimap/templates/` können optional `provider` und `model` vorgeben (im Start-Dialog überschreibbar). Agent-Inbox / Autopilot nutzt denselben `AgentProvider`-Mechanismus (`agy --print --output-format stream-json`).

## Tickets

[issues/](issues/)
