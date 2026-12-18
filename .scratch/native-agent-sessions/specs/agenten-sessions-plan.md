# Implementierungsplan für native Agenten-Sessions

Stand: 11. Dezember 2026 · [Spezifikation](../spec.md) · [Code-Arbeit](../code-work.md) · [Clickdummy](../prototype/agent-sessions/clickdummy.html)

**Zuerst [Ticket 01 · Codex-Abo mit Sign in with ChatGPT nachweisen](../issues/01-codex-abo-zugang-nachweisen.md).** Ein berechtigtes ChatGPT-Testkonto muss über den dokumentierten SIWC-Weg einen echten, gestreamten Auftrag im offiziellen Codex App Server abschließen. Dazu gehören die Bedingungen für die lokale Open-Source-Verteilung und ein überprüfbarer Weg ohne API-Abrechnung als Ausweichpfad. Die Modellliste reicht als Berechtigungsnachweis nicht aus. Der Kontoinhaber meldet sich im offiziellen Browserablauf selbst an. Bei fehlendem Zugang oder ungeklärter Nutzungsberechtigung dokumentiert der Spike die Sperre und die fehlende Evidenz. [OpenAI App-Server-Anbindung](https://developers.openai.com/siwc/token-sharing-open-source/codex-app-server) · [SIWC-Bedingungen](https://openai.com/policies/sign-in-with-chatgpt-terms/)

## Beschlossene Umsetzung

1. Der Feature-Branch startet bei `324d9e2c`. Der bestehende Entwurf und die Windows-Befunde aus 01 und 02 bilden die Grundlage für 03 bis 12. Unbestätigte Fähigkeiten bleiben gesperrt.
2. Minimap besitzt Session, Lauf und Entscheidungsstatus. Ein bestätigtes Laufende lässt die Session verfügbar, ein endgültiger Verbindungsverlust hält den Ausgang offen. Alte Session-Einträge öffnen als Terminal.
3. Codex nutzt den lokal installierten App Server und Sign in with ChatGPT. Der Hauptprozess schützt Kontodaten und prüft das Abo. Aufträge mit unklarem Ausgang werden nie erneut gesendet.
4. Die erste Vorschau umfasst den Vue-Chat über TanStack AI, das gemeinsame Raster und die persönliche Vorauswahl. Einmalige Auswahl und Fortsetzen folgen der Spezifikation.
5. Für Code-Arbeit gelten die bestätigten Grenzen der Arbeitskopie und einmalige, aktionsgebundene Entscheidungen. Änderungen am Entwurf wirken erst beim nächsten Auftrag. Quellen, Diff, Anhänge und Skills folgen dem geprüften Anbieterumfang.
6. Die Paketabnahme in 13 ist die Voraussetzung für die Folgearbeiten 14 bis 16. Jede Plattform und jeder Anbieter brauchen ihren eigenen Nachweis.

## Reihenfolge und Übergaben

| Etappe | Tickets | Übergabe und Grenze |
| --- | --- | --- |
| 1 · Machbarkeit | 01, 02 | Ein zulässiger Abo-Lauf, danach die tatsächlich beobachteten App-Server-Ereignisse und Fähigkeiten. 01 beantwortet Zugang und Abrechnung. 02 beantwortet Protokoll, Berechtigungs- und Laufzeitverhalten. Ein dokumentierter Blocker schaltet keinen Produktionspfad frei. |
| 2 · Durchgehende Lesevorschau | 03–07 | 03 legt gemeinsame Zustände, Port und Vertragsgrenzen fest. 04 liefert den Codex-Adapter, 05 führt Session und Lauf im Hauptprozess. 06 baut den Gesprächspfad in Vue über TanStack AI und typisiertes IPC. 07 integriert Start, Raster, Work-Reiter, Sortierung und gemeinsame Einstellungen. Diese Etappe eignet sich für eine interne Lesevorschau. |
| 3 · Überprüfbare Code-Arbeit | 08–12 | 09 bindet die gewählte Arbeitskopie und setzt Freigaben zur Laufzeit durch. 08 macht Einstellungen und Rechte sichtbar. 10 zeigt beobachtete Änderungen, Tests und Zeilenbezüge. 11 übergibt Dateikontext und Skills im Auftrag. 12 prüft Mehrfenster, Unterbrechung und Wiederanbindung. |
| 4 · Erste öffentliche Code-Freigabe | 13 | Mit berechtigtem Abo den vollständigen Ablauf im gepackten Minimap nachweisen. Nur geprüfte Kombinationen aus Plattform, Runtime-Version, Konto und Funktionen freigeben. |
| 5 · Weitere Anbieter und Workflow | 14–16 | Google und Claude qualifizieren eigenständig auf Basis des Codex-Vertrags. Workflow-Verknüpfungen, Worktree-Anlage beim Start und Übergabe an Editor oder Terminal können für die bereits freigegebene Laufzeit unabhängig davon umgesetzt werden. |

```mermaid
flowchart LR
  spike["01 Abo · 02 Protokoll"] --> runtime["03–05 Vertrag, Adapter, Lauf"]
  runtime --> chat["06 Chat · 07 gemeinsamer Einstieg"]
  runtime --> access["09 Worktree und Freigabe"]
  chat --> code["08, 10–12 Einstellungen, Review, Kontext, Wiederanbindung"]
  access --> code
  code --> release["13 Codex-Paketabnahme"]
  release --> other["14 Google · 15 Claude"]
  release --> workflow["16 Workflow und Übergabe"]
```

Die Tracker-Abhängigkeiten in den einzelnen Tickets sind maßgeblich. Nach 06 und 09 können Einstellungen und Review parallel umgesetzt werden. 11 folgt auf die für Zeilenbezüge benötigte Review-Grundlage. 12 kann parallel zu den UI-Erweiterungen laufen. Die Anbieter-Tickets beginnen nach dokumentierter Codex-Abnahme. Die Produktionsintegration erhält keinen generischen API-Schlüsselpfad und keine stillschweigende Abrechnung als Ersatz.

| Ticket | Ziel | Wartet auf |
| --- | --- | --- |
| [01](../issues/01-codex-abo-zugang-nachweisen.md) | Codex-Abo nachweisen | — |
| [02](../issues/02-codex-app-server-vertrag-erkunden.md) | Interaktiven Codex-App-Server-Vertrag erproben | 01 |
| [03](../issues/03-vertrag-und-zustandsmodell.md) | Vertrag, Ports und Zustandsmodell festlegen | 02 |
| [04](../issues/04-codex-abo-adapter.md) | Codex-Abo-Adapter umsetzen | 01, 03 |
| [05](../issues/05-sessionregister-und-laufeigentum.md) | Session-Register, Verlauf und Laufbesitz | 03, 04 |
| [composer/01](../../composer/issues/01-nativen-chat-im-session-feld-anzeigen.md) | Nativer Chat im bestehenden Session-Feld | 03, 05 |
| [07](../issues/07-session-art-in-start-und-workspace-integrieren.md) | Session-Arten im gemeinsamen Start und Workspace | 05, composer/01 |
| [08](../issues/08-sessionkontext-modell-und-freigaben-bedienen.md) | Kontext, Modell, Aufwand und Freigabeoberfläche | composer/01, 09 |
| [09](../issues/09-arbeitsordner-und-aktionsfreigaben.md) | Arbeitsordner, Worktree und wirksame Aktionsfreigaben | 04, 05 |
| [10](../issues/10-code-nachweise-diff-und-zeilenreview-anzeigen.md) | Testnachweise, Quelltext, Diff und Zeilenreview | composer/01, 09 |
| [composer/02](../../composer/issues/02-dateien-zeilen-und-skills-als-auftragskontext-uebergeben.md) | Dateien, Zeilen, Anhänge und Skills im Auftrag | composer/01, 10 |
| [12](../issues/12-wiederanbindung-und-lebenszyklus.md) | Wiederanbindung, Lebenszyklus und Konkurrenzfälle | 05, composer/01, 09 |
| [13](../issues/13-codex-paketabnahme.md) | Gepacktes Minimap mit echtem Codex-Abo abnehmen | 07, 08, 09, 10, composer/02, 12 |

Die Tickets 06 und 11 stehen seit dem 18. Dezember 2026 als [composer/01](../../composer/issues/01-nativen-chat-im-session-feld-anzeigen.md) und [composer/02](../../composer/issues/02-dateien-zeilen-und-skills-als-auftragskontext-uebergeben.md) im Bereich [Composer](../../composer/spec.md); die Nummern im Text oben meinen diese.
| [14](../issues/14-antigravity-acp-qualifizieren.md) | Antigravity-ACP-Adapter qualifizieren | 13 |
| [15](../issues/15-claude-code-abo-qualifizieren.md) | Native Claude-Integration mit Abo qualifizieren | 13 |
| [16](../issues/16-workflow-und-uebergabe.md) | Workflow-Verknüpfungen und Übergabe der Arbeitskopie | 09, 13 |

## Technische Schnittstellen für die Umsetzung

- **Hauptprozess:** Autoritative Session- und Lauf-IDs, verifizierter Arbeitsordner, Zugangsdaten, Rechteprofil, Freigabe-ID und bestätigter Ausgang. Bestehende Agent-Provider-Typen und Agent-Inbox-Abläufe auf Wiederverwendung prüfen. Zustandsübergänge und Wiederverbindung unabhängig von aktiven Renderer-Fenstern halten. [Architektur](../../../docs/architecture.md)
- **Renderer:** Die geordnete Projektion der Native-Session über die vorhandene Vertragsschicht empfangen. Das Vue-Chatfeld verwendet TanStack AI für Nachrichtenteile und Streamdarstellung. Session-Status und Aktionsfreigaben bleiben beim Hauptprozess. Die Session-Art wird beim Öffnen, Wiederherstellen und Ziehen in ein Feld explizit ausgewertet.
- **Arbeitskopie:** Erste Code-Abnahme im Hauptordner und in einem bereits vorhandenen Worktree. Die Laufzeit muss die gebundene Arbeitskopie durchsetzen. Der Worktree ist Dateitrennung, keine Prozess-Sandbox. Für Review werden belegte Anwendungseffekte oder protokollierte Dateivergleiche verwendet. Ein Checkout-weiter Git-Diff benötigt eine eigene Entscheidung zum bestehenden ADR. [Code-Arbeit](../code-work.md), [Git-Grenze](../../../docs/adr/0016-git-nur-fuer-worktrees.md)
- **Nachweise:** Spike-Berichte mit geprüfter Version, Plattform, Kontoart, Datum, Ergebnis und bereinigten Ereignissen. Automatisierte Tests verwenden Fakes oder bereinigte Protokoll-Fixtures. Paketabnahme und live nachgewiesene Abo-Nutzung bleiben eigene Prüfschritte.

## Entscheidungen am Ende der Spikes

- **01 bestanden:** Abo-Zugang und Abschluss eines echten Auftrags sind bestätigt. Mit 02 weitergehen.
- **01 blockiert oder unzulässig:** Grund und nächste zulässige Prüfmöglichkeit festhalten. Kein produktiver Abo-Adapter auf Basis eines alternativen Rechnungswegs.
- **02 mit begrenzten Fähigkeiten:** Ein belegtes Leseprofil kann intern erprobt werden. Für öffentliche Code-Arbeit müssen Rechte, echte Freigaben, Dateieffekt, Testausgabe und Wiederanbindung nachweisbar sein.
- **13 für eine Anbieter-/Plattformkombination bestanden:** Genau diese Kombination kann für Code-Arbeit freigegeben werden. Google und Claude bleiben bis zum jeweils eigenen Konto- und Laufzeitnachweis unverändert in ihrer bisherigen Verfügbarkeit.

Die Ticketkriterien bleiben offen, bis der jeweilige Nachweis vorliegt. Neue Tickets beginnen nach Tracker-Konvention in der Triage. Der Plan benennt 01 als Startreihenfolge und stellt keine Tickets automatisch dem Autopilot zu.
