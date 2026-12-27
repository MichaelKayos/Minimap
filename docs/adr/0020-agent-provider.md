# Agentenlaufzeiten hinter einem gemeinsamen Session-Vertrag

Beschlossen am 12. Dezember 2026, Umsetzung in [Agent Providers](../../.scratch/agent-providers/spec.md). Ersetzt die Festlegung aus [ADR 0019](0019-ein-vertrag-fuer-agent-provider.md), dass ein einzelner Session-Port die Hintergrund- und Übernahmefunktionen vorgibt. Die Trennung von Sessions und Inbox-Turns, eigene Datentypen sowie die Freigabeprüfung bleiben gültig. Codex darf interaktive Sessions unabhängig von einer Turn-Implementierung anbieten.

Claude startet Hintergrundjobs und hängt ein Terminal an. Eine interaktive CLI kann einen direkten Prozess benötigen. Der native Chat steuert dagegen Aufträge, Werkzeuganfragen und Antworten. Würde jeder Adapter alle drei Abläufe als Claude-Jobs nachbilden, müsste er unbelegte Zustände wie eine Attach-ID erfinden.

- Je App registriert der Hauptprozess konfigurierte Instanzen. Beschreibung und Verfügbarkeit sind Pflicht. Die optionalen Module aus dem [Vertrag](../../.scratch/agent-providers/specs/architektur.md) liefern nur nachgewiesene Fähigkeiten. ACP ist ein möglicher Adapter. Externen Code laden wir in dieser Ausbaustufe nicht.
- Die Minimap-ID verbindet Ansichten und Verweise. Anbieter, Konto, Speicher und Gespräch bleiben separat. Terminal und Chat sind Bedienarten. Wechsel verlangt bestätigte Identität und Freigabe, ein anderer Anbieter erhält eine neue verknüpfte Session.
- Ein gemeinsamer Zugriffsschutz reserviert vor dem ersten Warten. Die bestehenden Zustandsmodelle führen ihre spezialisierten Regeln weiter. Weder Prozessverlust noch ein alter gespeicherter Stand erteilen Schreibrechte.
- SQLite hinter einem Port hält lokale Zuordnungen, Verlauf und Index. Qualifikation im Paket und rücksetzbare Migration gehen der Umschaltung voraus. Das Ticketformat und providerseitige Originale bleiben unangetastet.
- Registrierung, geprüfter IPC und Tests bilden die gemeinsame Oberfläche für Entwickler. Keine Anbieter-SDKs im Renderer. Erst vorhandene Implementierungen kapseln, dann Aufrufer umstellen und Übergänge abbauen. Die [Abnahme](../../.scratch/agent-providers/specs/kompatibilitaet.md) erfolgt je Fähigkeit und Plattform.

## Zusammenspiel mit den nativen Sessions

Das Anbieterregister bindet jede Instanz einmal ein. Startdialog, Vorlagen und Einstellungen wählen dieselbe Kombination aus Instanz und Bedienart. Für einen Chat verwendet die Session-Verwaltung das registrierte `NativeAgentProvider`-Modul. Dort bleiben Verlauf, Wiederaufnahme, Anhänge, Warteschlange und Freigabeanfragen. Das Fenster nutzt die vorhandenen Workspace-Felder und deren Aktionen.

Die native Schicht definiert mit `permittedNativeProfiles` die belegten Zugriffsprofile. Anbieterangebot, Dialog und erneute Prüfung vor einem Auftrag verwenden diese Funktion. Die Ordnerregel kann die Auswahl weiter einschränken. Eine ausdrücklich gesperrte Shell erlaubt einem Anbieter, reine Dateifreigaben anzubieten. Ein fehlender oder ungeklärter Nachweis reicht dafür nicht.

Codex-Chat und direkte CLI teilen die Anbieterkennung. Aus einer PTY oder einem gefundenen Verlauf folgt weder eine bestätigte Chat-Identität noch ein Nachweis über die Abrechnung. Die Prüfung des Kontos und die Reservierung des Schreibzugriffs bleiben getrennt.

## Nachtrag vom 23. Dezember 2026: Was nach SQLite wechselt

Der Nutzer hat entschieden: Die Sessions bleiben in JSON. Ist das Persistenz-Review (architecture/166) abgenommen, wechseln nur die Verläufe zu SQLite; Zuordnungen und Index der Sessions bleiben in JSON. Das schränkt den Satz zu SQLite oben ein. Die Bedingungen dort gelten weiter: Qualifikation im Paket und rücksetzbare Migration vor der Umschaltung. Das Register der Arbeitskontexte (`work-contexts.sqlite`) ist nicht betroffen.
