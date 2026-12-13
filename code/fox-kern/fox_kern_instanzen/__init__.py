# SPDX-License-Identifier: AGPL-3.0-or-later
# Copyright (c) 2026 SÆPHRiX
"""Fox-Kerninstanzen: fünf Kopien des Fox-Kerns in einem Paket (lokal, ohne eigenes Deployment)."""
from .instanz import FoxInstanz, FACHGEBIETE, ist_besitzer
from .paket import FoxKernInstanzen

__all__ = ["FoxInstanz", "FoxKernInstanzen", "FACHGEBIETE", "ist_besitzer"]
