# Kontextmessung und Verdichtung je Anbieter getrennt nachweisen

16. Dezember 2026 · Für [M15](../../.scratch/native-agent-sessions/specs/m15-entscheidungen.md) beschlossen. Umsetzung und Nachweise stehen aus.

## Anlass

Ein Anbieter kann einen Verbrauch melden oder eine Verdichtung anzeigen, ohne deren Auslösung zu unterstützen. Differenzen zweier Gesamtwerte erlauben keine zuverlässige Zuordnung zu einzelnen Quellen.

## Entscheidung

Im Sinne von [ADR 0020](0020-agent-provider.md) weist jede Laufzeit Messung, Modellgrenze, Quellenanteile, Beobachtung, manuelle Auslösung, Abschluss und Folgemessung getrennt nach. Ein Messwert gehört zu Modell, Session, Ausführung, Zeitpunkt und Herkunft. Übermittelte Inhalte, aktuelle Belegung und Abrechnung bleiben getrennt. Schätzungen und zuletzt bekannte Werte ausdrücklich kennzeichnen. Fehlende Werte bleiben unbekannt. Nur vergleichbare aktuelle Werte erlauben Prozentangaben und Schwellenhinweise.

Ein Modellwechsel entwertet die aktuelle Messung. Wiederanbindung liefert zunächst höchstens einen früheren Wert. Eine geleerte Anzeige beweist weder einen Abschluss noch null Verbrauch. Konfigurierbare Hinweise bei 70, 85 und 95 Prozent lösen keinen Auftrag aus. Eine Schätzung sperrt den Chat nicht.

## Folgen

Native Verdichtung nur nach ausdrücklichem Auftrag bei belegter Fähigkeit und zulässigem Sessionzustand. Beobachterrolle, laufende Arbeit und offene Entscheidungen sperren den Auftrag. Anbieterereignisse eindeutig zuordnen und einmal verarbeiten. Bei Abbruch oder ungewisser Antwort keine automatische Wiederholung. Zeitpunkt, Herkunft und verfügbare Vorher- und Nachherwerte bleiben erhalten.

Der kontrollierte Wechsel in einen neuen Chat bleibt ein eigener Weg über den bearbeitbaren Entwurf. Nur die bestätigte Auswahl geht beim nächsten Auftrag an den Empfänger. Eine Zusammenfassung ersetzt weder Arbeitsstand noch lokalen Verlauf. Der Funktionsumfang kann je Anbieter variieren. Vor Freigabe sind echte Nachweise je unterstützter Kombination erforderlich.
