import sys
import unittest
from pathlib import Path
from unittest.mock import patch
from fox_kern_instanzen.paket import FoxKernInstanzen

sys.path.insert(0, str(Path(__file__).resolve().parent / "extras"))
from nexus import Nexus

class CoreNexusTests(unittest.TestCase):
    def test_core_request_instrumentation(self):
        core = FoxKernInstanzen(nexus=Nexus())
        with patch.object(core, "_frage", return_value={"antwort":"fixture"}) as operation:
            self.assertEqual(core.frage("test"), {"antwort":"fixture"})
            operation.assert_called_once_with("test", "gast", 1)
        self.assertEqual(core._lage()["nexus"]["latency"]["count"], 1)

    def test_default_unchanged(self):
        core = FoxKernInstanzen()
        self.assertNotIn("nexus", core._lage())
        with patch.object(core, "_frage", return_value={"antwort":"fixture"}):
            self.assertEqual(core.frage("test"), {"antwort":"fixture"})
