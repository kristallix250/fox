import unittest
from nexus import Nexus

class NexusTests(unittest.TestCase):
    def test_operation_and_metrics(self):
        nexus = Nexus()
        self.assertEqual(nexus.invoke(lambda x: x + 1, 2), 3)
        self.assertEqual(nexus.snapshot()["latency"]["count"], 1)

    def test_review_blocks_missing_evidence(self):
        result = Nexus().release_review({})
        self.assertFalse(result["ready_for_review"])
        self.assertFalse(result["deployment_authorized"])

    def test_error_propagates(self):
        nexus = Nexus()
        with self.assertRaises(ZeroDivisionError):
            nexus.invoke(lambda: 1 / 0)
        self.assertEqual(nexus.snapshot()["latency"]["count"], 1)
