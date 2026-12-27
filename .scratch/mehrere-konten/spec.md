---
title: "Mehrere Konten"
description: "Mehrere Konten eines Agentenanbieters in Minimap hinzufügen, anmelden, mit Status und Kontingent sehen und je Session oder Ordner wählen."
---

# Mehrere Konten

Eine Entwicklerin hat drei Claude-Abos, ein Codex-Konto und Ollama auf ihrem Rechner. In Minimap sieht sie alle Konten an einer Stelle. Jedes zeigt ein Statuswort und das eigene Kontingent. Für jeden Ordner legt sie ein Standardkonto fest, und beim Start einer Session wählt sie bei Bedarf ein anderes. Minimap wechselt nie von sich aus das Konto, rechnet keine Kontingente zusammen und kopiert keine Anmeldedaten.

Der Bereich setzt [Agent Providers](../agent-providers/spec.md) Q19 („Mehrere Profile später verwalten“) und Q32 (Instanz, Konto und Identität getrennt) um. Er hat einen eigenen Ordner, weil er Einstellungen, Startdialog, Sessionliste, Kontingent und Autopilot zugleich ändert und eigene Bedingungen der Anbieter berücksichtigen muss.

- [Entwurf und Entscheidungen](specs/konten.md), Grilling vom 20. Dezember 2026, Q1 bis Q20, am 23. Dezember 2026 mit dem Code abgeglichen (D1 bis D18)
- [Recherche: Anbieter und Nutzungsbedingungen](research/konten/anbieter-und-bedingungen.md), Primärquellen mit Stand vom 20. Dezember 2026
- [ADR 0037: Ein Konto ist ein eigener Konfigurationsordner, Minimap wechselt nie selbst](../../docs/adr/0037-konten-als-eigene-konfigurationsordner.md)

Nicht Teil dieses Bereichs sind Gemini, entfernte Ollama-Hosts ([ollama-integration/16](../ollama-integration/issues/16-entfernte-hosts.md), noch nicht gemergt) und Ollama-Cloud.
