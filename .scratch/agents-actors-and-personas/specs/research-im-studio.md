# Research im Studio · Iteration 2

Stand 15.12.2026 · [Entscheidungen A1–A9](../spec.md) · [Domänenmodell](akteure.md) · [Clickdummy](../prototype/akteure/README.md)

**Ziel für die kreative Leitung.** Ich kann eine Beobachtung sofort festhalten, sie später mehreren Personas zuordnen und für einen konkreten Entwurf eine Änderung anfordern. Ich entscheide vor dem Senden, welchen Wortlaut die KI erhält.

## Ein Durchlauf als Abnahmebeispiel

1. Im Studio unter „Research“ eine Beobachtung mit Fallkürzel B-02 ohne Persona erfassen. Beispieltext „Nach zwei Sekunden scannt P-02 erneut.“
2. Mira und Jan anlegen. B-02 mit beiden verknüpfen. Nach einem Neustart finden beide dieselbe Notiz. Ein zweiter Rechner mit demselben Projekt sieht die Personas, aber keine Notiz und keine Zuordnung.
3. Aus B-02 die eigene Erkenntnis „Die ausstehende Bestätigung ist zu leicht zu übersehen“ formulieren. Am geöffneten Entwurf v1 bereits „Scan bestätigen“ eingeben. Die Erkenntnis ergänzen. Das Fallkürzel und der Originaltext fehlen im Feedback.
4. Separat aus einem Interview „Ich warte auf einen Ton“ markieren. Den exakten Ausschnitt prüfen, gezielt übernehmen und bei Bedarf wieder entfernen. Vor Freigabe bleibt v1 unverändert.
5. Über den bestehenden Weg aus [Design Studio 28](../../design-studio/issues/28-idee-bis-zur-zweiten-version.md) v2 erstellen. Die Rückmeldung im Verlauf enthält nur den tatsächlich freigegebenen Text. Die Beobachtung im Pool bleibt unverändert.

## Baufolge

| Ticket | Ergebnis nach der Abnahme | Wartet auf |
|---|---|---|
| [29](../issues/29-research-pool.md) | Erste Notiz erfassen und wiederfinden | – |
| [30](../issues/30-personas-im-projekt.md) | Personas im selben Studio anlegen und bearbeiten | 29 |
| [31](../issues/31-notizen-zuordnen.md) | Eine Quelle mehreren Personas zuordnen und direkt an der Persona schreiben | 30 |
| [32](../issues/32-erkenntnis-ins-feedback.md) | Eine eigene Erkenntnis gezielt an v1 weitergeben | 31 |
| [33](../issues/33-originalzitat-auswaehlen.md) | Einen Originalausschnitt nach Vorschau ergänzen | 32 |

Die Umsetzung setzt den hier vorhandenen Code von [Design Studio 28](../../design-studio/issues/28-idee-bis-zur-zweiten-version.md) voraus. Der gemeinsame Stand enthält ihn seit `fd3c3e36c`. Bei einem Wechsel auf einen anderen Zweig zuerst die Codebasis prüfen. Der formale Abschluss von 28 bleibt getrennt. Die Übergabe an Ready schaltet den Autopiloten nicht ein.

## Gemeinsame Festlegungen für die Umsetzung

**R1 · Zugang.** Der Reiter Studio erhält neben „Idee ausprobieren“ den Einstieg „Research“. Die Studio-Seite und der aktive Prototyp bleiben beim Wechsel der Seitenleistenansicht bestehen. Zurück führt zur vorherigen Ansicht. Der direkte Weg aus [Design Studio 28](../../design-studio/issues/28-idee-bis-zur-zweiten-version.md) bleibt ohne Research-Einrichtung nutzbar. Neue UI-Texte kommen aus dem deutschen und englischen Katalog.

**R2 · Lokale Quellen.** Eine Sammlung pro Umgebung in der lokalen App-Ablage. Quelle und Text sind Pflicht, die Art ist Interview oder Beobachtung. Eine stabile Kennung unterscheidet auch wortgleiche Notizen. Der Hauptprozess ermittelt die Umgebung aus dem Fenster. Beim Wechsel dürfen auch verspätete Ergebnisse keine Einträge der vorherigen Umgebung zeigen. Ohne Zuordnung bleibt eine Notiz im Pool. Keine Ablage von Rohtext, Quellenkürzeln oder Zuordnungen in Projektdateien, Prompts oder Protokollen. Einträge aus der KI-Simulation sind keine Nutzeraussagen.

**R3 · Teilbare Personas.** Eine Datei je Persona unter `.minimap/studio/personas/<id>.json` mit Schemafassung, stabiler ID, Anzeigename, Rolle, Ziel und Arbeitsbedingungen. Namen sind keine Schlüssel. Neue Dateien exklusiv anlegen, Änderungen nur gegen den gelesenen Stand. Bei einer neueren oder defekten Datei die intakten Profile weiter anzeigen und die betroffene Datei unangetastet lassen. Kein automatischer Git-Commit. Nur die lokale Sammlung hält die Beziehung von Notiz-ID zu Persona-IDs. Fehlt ein Profil, bleiben Notiz und Verweis erhalten und lassen sich lokal lösen.

**R4 · Übergabe.** Eine Erkenntnis ist eine vom Nutzer verfasste Interpretation mit lokalen Quellverweisen. Übernahme hängt den bewusst ausgewählten Text mit Zeilenumbruch an den bestehenden Entwurf der gewählten Version an. Kein automatisches Senden. Fehlt das Ziel, wechselt die Version, läuft bereits eine Generierung oder würden 4.000 Zeichen überschritten, bleibt der Entwurf unverändert. Kein Kürzen. Die Person kann nach der Korrektur erneut übernehmen. Der bestehende Freigabedialog aus [Design Studio 28](../../design-studio/issues/28-idee-bis-zur-zweiten-version.md) zeigt den endgültigen Inhalt.

**R5 · Zitat.** Nur eine nicht leere, zusammenhängende Auswahl aus einer Interviewnotiz darf als Originalzitat angeboten werden. Die Vorschau zeigt Wortlaut und Zielversion. Sie benennt Anbieter und Versionsdatei im Projekt als mögliche Empfänger nach dem Senden. Erst die bestätigte Auswahl gelangt ins editierbare Feedback. Es gibt keine automatische Beigabe des restlichen Interviews. Das spätere Lösen einer Quelle verändert bereits gespeicherte Versionen nicht rückwirkend.

**R6 · Prüfung.** Je Ticket die betroffenen Unit- und Komponententests ergänzen, bei Dateizugriffen den echten IPC-Vertrag und isolierte Testordner einbeziehen. Ausschließlich erfundene Daten verwenden. Den Hauptweg in Electron mit Ersatzanbieter nachweisen. Die Abnahmekriterien werden erst nach den Prüfungen aus [AGENTS.md](../../../AGENTS.md) abgehakt. Fehler ins Ticket schreiben. Die umsetzende Session schließt keine Tickets.

## Parallele Discovery · Runde 3

Der Stand [a092c22d9](../prototype/akteure/README.md) und R1–R6 bilden die Referenz für die laufenden Bauarbeiten. Neue Clickdummy-Versuche erhalten einen eigenen Einstieg. Ändert sich eine bereits vereinbarte Anforderung, hält die Discovery den Unterschied als Folgearbeit fest. Der laufende Auftrag behält seine Abnahmebasis.

| Während der Umsetzung | Versuch mit der kreativen Leitung | Entscheidung und nächster Zuschnitt |
|---|---|---|
| 29–30 | [34 · Gegenbelege](../issues/34-gegenbelege-im-clickdummy.md). Mira wartet auf den Ton. Eine zweite Beobachtung zeigt, dass sie auch bei hörbarem Ton zweimal scannt. | Gehört der Unterschied zur Person, zur Situation oder zur Hypothese? Daraus ein Ticket für den kleinsten nachvollziehbaren Umgang mit Gegenbelegen ableiten. |
| 29, vorgezogen | [35 · Journey und Test](../issues/35-journey-zum-test.md). Eine doppelte Meldung und zwei bewusste Scans haben dasselbe sichtbare Ergebnis. | A13 trennt Testplan und Ergebnis. Die zweite Person erprobt, welche Angaben ihr noch fehlen. Danach Journey und Testprotokoll getrennt schneiden. |
| 32–33 | Den Weg vom Befund zum freigegebenen Feedback in der App und im Clickdummy mit demselben Beispiel vergleichen. | Festhalten, welche Texte die Person vor dem Absenden erwartet hat. Nur beobachtete Lücken als Änderungsauftrag formulieren. |

## Kontinuierliche Übergabe

**Nachtrag aus Runde 3A.** [A10–A12](../spec.md) gelten für die nächste Ausbaustufe. Die bereits beschriebenen Abrufe und das Dateiformat aus 30 bleiben deren Ausgangsstand. [36](../issues/36-persona-versionen.md) erweitert den Stand aus 31 um Freigaben, Vergleich und Wiederherstellung. [37](../issues/37-evidenz-je-version.md) ergänzt die lokalen Belegbeziehungen. Beide können unabhängig von der Wahl zwischen den KI-Vorschlägen spezifiziert werden. Die Auswahl und automatische Erkennung durch ein echtes Modell ist noch Gegenstand von 34. [Aktueller Rundgang](../../design-studio/prototype/produktstudio-gesamt/README.md).

- **Zum Start eines Bautickets** benennt die Umsetzung die verwendete Entscheidung und den Stand des Beispiels. Die Discovery bearbeitet schon die nächste offene Frage.
- **Nach jedem Durchspielen** notiert die Discovery im jeweiligen Prototyp-Ticket die getestete Situation, Variante, Beobachtung, Gegenbeispiel und Entscheidung. Aussagen aus der Simulation bleiben als solche markiert. Offene Fragen erhalten einen konkreten nächsten Versuch.
- **Sobald eine Entscheidung fällt** übernimmt die Discovery sie nummeriert in die Spec und in beobachtbare Kriterien eines kleinen Umsetzungstickets. Ein positiver Weg, ein Abbruch oder Fehler, Datenherkunft, betroffene Oberfläche, Testweg und echte Abhängigkeiten müssen klar sein. Ein fehlendes Produkturteil bleibt in Clarify.
- **Direkt nach der Prüfung** erhält ein vollständiges `task`- oder `bug`-Ticket `ready-for-agent` ohne `stage`. Das Board hält es bei offenen Blockern zurück. Ein Prototyp oder eine Research-Frage bleibt bei der gemeinsamen Arbeit. Es gibt keinen Kalendertermin und keine Mindestzahl künstlich erzeugter Tickets.
- **Bei jeder Abnahme** kontrollieren wir, wie viele neue Tickets tatsächlich startbar sind. Wenn außer dem laufenden Ticket keines frei ist, prüfen wir zuerst offene Abnahmen und Blocker. Ist die nächste Entscheidung noch ungeklärt, spielen wir genau diese Lücke durch. Neue Forschungsfragen haben Vorrang vor spekulativen Bauaufträgen.

### Vorlage für die nächste Runde

| Ausgangsstand und Schritt | Beobachtung und Herkunft | Alternative und Gegenbeispiel | Entscheidung | Folgeauftrag oder nächste Frage |
|---|---|---|---|---|
| Beispiel · B-02, Bestätigung | Fiktive Notiz über erneutes Scannen | Dieselbe Scan-ID könnte zweimal ankommen | Noch offen | Ticket 35 |


[Discovery 50](../issues/50-affinity-und-journey.md) vertieft die freie Zuordnung zu Themen und Journey-Schritten. [Discovery 51](../issues/51-kontext-und-datenschutz.md) behandelt den Zugriff auf die zugrunde liegenden Notizen.
