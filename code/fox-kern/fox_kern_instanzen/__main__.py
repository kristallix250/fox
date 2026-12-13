# SPDX-License-Identifier: AGPL-3.0-or-later
# Copyright (c) 2026 SÆPHRiX
"""Start: python3 -m fox_kern_instanzen  (im Ordner code/fox-kern)"""
import argparse
import json

from .paket import FoxKernInstanzen


def main() -> int:
    p = argparse.ArgumentParser(prog="fox_kern_instanzen", description="Fünf Fox-Kerninstanzen (lokal, Regelmodus ohne GPU).")
    p.add_argument("--auftrag", help="Einzelner Auftrag, danach Ende")
    p.add_argument("--absender", default="gast", help="angemeldeter Absender (SÆPHRiX wird nur darüber erkannt)")
    p.add_argument("--klone", type=int, default=1, help="1 bis 5 Instanzen, Konsens bei mehr als 1")
    p.add_argument("--sentinel", action="store_true", help="Enzo-Sentinel starten (nur 127.0.0.1, nur lesen, braucht den Schalter in extras)")
    p.add_argument("--status", action="store_true", help="Status ausgeben")
    a = p.parse_args()
    with FoxKernInstanzen(sentinel=a.sentinel) as fox:
        if a.status:
            print(json.dumps(fox.status(), ensure_ascii=False, indent=2))
            return 0
        if a.auftrag is not None:
            print(json.dumps(fox.frage(a.auftrag, a.absender, a.klone), ensure_ascii=False, indent=2))
            return 0
        print("Fox-Kerninstanzen fox-01 bis fox-05 laufen. Eingabe, leer oder 'ende' beendet. /hilfe zeigt Befehle.")
        while True:
            try:
                zeile = input("Du> ").strip()
            except EOFError:
                break
            if zeile.lower() in ("", "ende", "exit"):
                break
            r = fox.frage(zeile, a.absender, a.klone)
            print("%s> %s" % (r["gewaehlt"] or "fox", r["antwort"]))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
