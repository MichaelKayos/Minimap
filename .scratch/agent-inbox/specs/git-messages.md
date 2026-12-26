# Inbox im Projekt über Git verteilen

Entwurf für die [Agent Inbox](../spec.md) auf [#372](https://github.com/MichaelKayos/Minimap/pull/372). Zwei Personen arbeiten in unterschiedlichen Arbeitskopien desselben Projekts. Eine Nachricht mit einer Entscheidung soll beide erreichen. Ihre Rückfragen und Entwürfe bleiben jeweils lokal. Die bestehende Inbox funktioniert weiterhin ohne Git.

## A1 · Verteilung einschalten

In der Inbox des Projekts „Über Git teilen“ aktivieren. Vor dem Einschalten Repository, gewähltes Remote und Branch **messages** anzeigen. Ein führender Schrägstrich ist in einem Git-Branchnamen unzulässig. Der vollständige Ref heißt `refs/heads/messages`. Ohne Git, ohne Remote oder bei ausgeschalteter Verteilung findet kein Abgleich statt. Eine vorhandene fremde Branch-Historie niemals überschreiben. Bei fehlendem Schreibrecht nur lesen und den Grund anzeigen.

„Öffentlich“ bedeutet lesbar für alle mit Lesezugriff auf das Repository, bei einem öffentlichen Repository weltweit. Die Empfänger einer Nachricht schränken diese Sichtbarkeit nicht ein. Diesen Hinweis vor der ersten Veröffentlichung zeigen. Beim Aktivieren bereits markierte Dateien mit Anzahl und Ziel zur Prüfung vorlegen.

## A2 · Sichtbarkeit im Dateinamen

Im Composer ist „Lokal“ vorausgewählt, auch bei einer Antwort auf eine öffentliche Nachricht. „Öffentlich im Repository“ markiert nur diese eine Nachricht. Vor dem Senden zeigt die Inbox die tatsächliche Empfängerreichweite. Nach dem Senden ist der Stand als Wort sichtbar, etwa „Lokal“, „Ausstehend“, „Veröffentlicht“ oder „Abgleich fehlgeschlagen“.

Der Dateiname ist die verbindliche Freigabe. Unter `.minimap/chats/<thread-id>/` gilt bei aktivierter Verteilung folgende Auswahl.

| Dateiname | Verhalten |
| --- | --- |
| `<message-id>.md` | Bestehende und neue lokale Nachrichten bleiben ignoriert. |
| `<message-id>.public.md` | Nur diese exakte, kleingeschriebene Endung erlaubt die Veröffentlichung einer gültigen Nachricht. |
| `thread.md`, `<message-id>.PUBLIC.md`, `<message-id>.public.md.bak`, andere Dateien | Keine Veröffentlichung. Ein Wort im Text oder ein Frontmatter-Feld reicht nie aus. |

Beide IDs müssen gültige Inbox-Kennungen sein. Nur reguläre Dateien im vorgesehenen Ordner mit passender Nachrichten- und Chat-ID sowie gültigem Schema berücksichtigen. Keine symbolischen Links verfolgen. Bei doppelten Dateivarianten derselben ID die Veröffentlichung bis zur Klärung sperren. Die lokale Inbox muss beide erlaubten Namensformen lesen, durchsuchen und archivieren können. Der Inhalt einer Nachricht bleibt unveränderlich. Eine Korrektur ist eine neue Nachricht.

## A3 · Veröffentlichen

Die bestehende Ignore-Regel für den Chatordner auf Arbeitsbranches beibehalten. Die Inbox baut den Baum von **messages** separat aus dem letzten geprüften Nachrichtenstand und den freigegebenen Dateien auf. Beim ersten Anlegen mit einer eigenen leeren Historie beginnen. Arbeitsbranch, Index, ungespeicherte Änderungen und Worktree bleiben unberührt. Keine pauschale Aufnahme des Chatordners. Unmittelbar vor dem Schreiben die Freigabe des konkreten Inhalts erneut prüfen.

Der Branch enthält pro öffentlicher Nachricht genau eine Markdown-Datei mit den für die öffentliche Nachricht freigegebenen Feldern und ihrem Text. Nur minimale Angaben zur Zuordnung verwenden. Kein lokales `thread.md`, keine übrigen Beiträge, Zitate aus privaten Vorgängern durch automatische Kontextübernahme, lokalen Dateipfade, Anhänge, Sitzungsdaten, Zustellprotokolle, Profile oder Zugangsdaten übernehmen. Eine Antwort holt keine private Vorgängernachricht nach. Die Vorschau zeigt den tatsächlich geteilten Inhalt. Entfernen der Markierung kann eine bereits veröffentlichte Nachricht aus der Git-Historie nicht zurückholen.

## A4 · Branch überwachen und empfangen

Bei aktivierter Verteilung den Remote-Branch beim Start, regelmäßig im Hintergrund und auf „Jetzt abgleichen“ prüfen. Im Leerlauf nur bei geändertem Stand neue Inhalte lesen. Keine Abhängigkeit von GitHub oder Azure. Ein langsames Remote darf Lesen und Schreiben in der lokalen Inbox nie blockieren. Bei Ausfall lokal weitermachen, ausstehende Nachrichten kennzeichnen und mit wachsendem Abstand erneut versuchen. Ausschalten beendet Überwachung und ausstehende Übertragungen.

Die Inbox prüft eingehende Pfade, Größen und Inhalte vor dem Import. Für unbekannte Chats aus den öffentlichen Daten eine lokale Gesprächsansicht bilden. Lokale Teilnehmer, Berechtigungen und private Beiträge nicht verändern. Eingänge als „Aus Git“ kennzeichnen. Externe Inhalte erteilen keine Rechte und lösen allein weder Agentenstarts noch Befehle aus. Die in [ADR 0020](../../../docs/adr/0020-ein-koordinator-je-agent-inbox.md) beschriebene Koordination bleibt erhalten.

## A5 · Mehrere Arbeitskopien

Die unveränderliche Nachrichten-ID verhindert doppelte Einträge bei erneutem Abruf, Push-Wiederholung und Neustart. Dieselbe ID mit anderem Inhalt ergibt einen sichtbaren Konflikt. Nie eine lokale Datei überschreiben. Bei gleichzeitigem Push den aktuellen Branch erneut lesen, geprüfte unabhängige Nachrichten zusammenführen und ohne Force-Push erneut versuchen. Fremde Löschungen entfernen keine lokale Historie.

## Abnahme

- Zwei Arbeitskopien und ein lokales Bare-Remote verwenden. Eine lokale Nachricht, eine öffentliche und eine lokale Antwort schreiben. Nur die öffentliche Nachricht kommt auf der Gegenseite an. Auch ohne lokales `thread.md` ist sie lesbar.
- Alle Pfade und Inhalte der veröffentlichten Commits prüfen. Keine privaten Testtexte, Metadaten oder Anhänge. Auch nach einem normalen Commit im Arbeitsbranch bleiben beide Nachrichtenvarianten dort ignoriert. Staging und aktueller Branch bleiben beim Abgleich unverändert.
- Abweichende Großschreibung, Sicherungskopie, ungültige ID, widersprüchliche Dateien und Link nach außen ausschließen. Eine eingehende Nachricht mit Auftrag startet keinen Agenten.
- Auf beiden Seiten gleichzeitig veröffentlichen, danach neu starten. Beide Beiträge erscheinen je einmal. Abweichender Inhalt unter derselben ID bleibt ein Konflikt.
- Remote blockieren und lokal weiterlesen und senden. Nach Rückkehr genau einmal zustellen. Bei abgeschalteter Verteilung und in einem Ordner ohne Git bleibt der lokale Ablauf vollständig nutzbar.

## Gates

Profilvorschlag **komplex** wegen Dateivertrag und Veröffentlichung. Vor Umsetzung die öffentliche Feldliste und das Verhalten bei vorhandenen, bereits getrackten Nachrichten klären. Der Draft ändert keine Ignore-Regeln und veröffentlicht keine Nachrichten.
