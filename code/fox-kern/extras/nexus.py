"""Explicit local adapter; no automatic activation or deployment."""
from velocity_metrics import LatencyMetrics
from eminence_gate import evaluate

class Nexus:
    def __init__(self, capacity=1024):
        self.metrics = LatencyMetrics(capacity)

    def invoke(self, operation, *args, **kwargs):
        with self.metrics.measure():
            return operation(*args, **kwargs)

    def snapshot(self):
        return {"latency": self.metrics.snapshot()}

    def release_review(self, evidence):
        return evaluate(evidence)
