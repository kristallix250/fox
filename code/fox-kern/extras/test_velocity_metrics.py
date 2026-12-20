import unittest
from velocity_metrics import LatencyMetrics

class VelocityTests(unittest.TestCase):
    def test_empty(self):
        self.assertIsNone(LatencyMetrics().snapshot()["p99_ms"])

    def test_capacity(self):
        metrics = LatencyMetrics(2)
        for _ in range(3):
            with metrics.measure():
                pass
        result = metrics.snapshot()
        self.assertEqual(result["count"], 2)
        self.assertLessEqual(result["p50_ms"], result["p99_ms"])

    def test_exception_recorded(self):
        metrics = LatencyMetrics()
        with self.assertRaises(RuntimeError):
            with metrics.measure():
                raise RuntimeError()
        self.assertEqual(metrics.snapshot()["count"], 1)

    def test_invalid_capacity(self):
        for capacity in (0, -1, True, 100001):
            with self.assertRaises(ValueError):
                LatencyMetrics(capacity)
