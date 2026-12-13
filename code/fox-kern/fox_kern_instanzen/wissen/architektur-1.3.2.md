# Architektur 1.3.2
## Herz, Kopf, Arme, Beine
- ENZO ist das Herz und der Koordinator. Er enthält den Schwarm (50 Klone als Threads mit gemeinsamer Warteschlange, 5 Kernkopien mal 10), den Enzo-Sentinel und die Oberfläche.
- FOX ist der Kopf. Die Klone sind die Arme. Die zweite Instanz sind die Beine.
- ENZO koordiniert die getrennten Komponenten FOX, LEO, DASH und die zweite Instanz.
- Der Enzo-Sentinel bindet nur an 127.0.0.1, beobachtet nur, stoppt keine Dienste und hat keinen öffentlichen Zugang.
