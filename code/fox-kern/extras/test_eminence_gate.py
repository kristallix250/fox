import unittest
from eminence_gate import evaluate, REQUIRED_CHECKS

class EminenceTests(unittest.TestCase):
    def setUp(self):
        self.evidence = dict.fromkeys(REQUIRED_CHECKS, True)
        self.evidence.update(fps_4k=240, resolution=[3840, 2160], hardware="test fixture")

    def test_complete_evidence_only_allows_review(self):
        result = evaluate(self.evidence)
        self.assertTrue(result["ready_for_review"])
        self.assertFalse(result["deployment_authorized"])

    def test_missing_evidence(self):
        self.assertFalse(evaluate({})["ready_for_review"])

    def test_each_required_check(self):
        for key in REQUIRED_CHECKS:
            for value in (False, None, 1, "true"):
                with self.subTest(key=key, value=value):
                    result = evaluate(dict(self.evidence, **{key: value}))
                    self.assertIn(key, result["blockers"])
                    self.assertFalse(result["ready_for_review"])

    def test_invalid_fps(self):
        for fps in (239.99, float("nan"), float("inf"), True, "240", None):
            with self.subTest(fps=fps):
                self.assertIn("fps_4k", evaluate(dict(self.evidence, fps_4k=fps))["blockers"])

    def test_invalid_hardware_and_resolution(self):
        result = evaluate(dict(self.evidence, hardware=" ", resolution=[1920,1080]))
        self.assertIn("hardware", result["blockers"])
        self.assertIn("resolution", result["blockers"])

if __name__ == "__main__":
    unittest.main()
