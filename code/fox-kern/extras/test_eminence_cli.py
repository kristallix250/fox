import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path
from eminence_cli import main
from eminence_gate import REQUIRED_CHECKS

class CliTests(unittest.TestCase):
    def run_evidence(self, raw):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "evidence.json"
            path.write_text(raw, encoding="utf-8")
            output = io.StringIO()
            with contextlib.redirect_stdout(output):
                status = main([str(path)])
            return status, json.loads(output.getvalue())

    def test_missing_checks(self):
        status, result = self.run_evidence("{}")
        self.assertEqual(status, 1)
        self.assertFalse(result["deployment_authorized"])

    def test_invalid_input(self):
        for raw in ("[]", "not JSON", "null"):
            status, result = self.run_evidence(raw)
            self.assertEqual(status, 2)
            self.assertFalse(result["ready_for_review"])

    def test_review_only(self):
        evidence = dict.fromkeys(REQUIRED_CHECKS, True)
        evidence.update(fps_4k=240, resolution=[3840,2160], hardware="fixture")
        status, result = self.run_evidence(json.dumps(evidence))
        self.assertEqual(status, 0)
        self.assertFalse(result["deployment_authorized"])

if __name__ == "__main__":
    unittest.main()
