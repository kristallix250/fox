"""Opt-in local latency measurement, without network or background tasks."""
from collections import deque
from contextlib import contextmanager
from math import ceil
from threading import Lock
from time import perf_counter_ns

class LatencyMetrics:
    def __init__(self, capacity=1024):
        if type(capacity) is not int or not 1 <= capacity <= 100000:
            raise ValueError("invalid capacity")
        self._samples = deque(maxlen=capacity)
        self._lock = Lock()

    @contextmanager
    def measure(self):
        start = perf_counter_ns()
        try:
            yield
        finally:
            elapsed = perf_counter_ns() - start
            with self._lock:
                self._samples.append(elapsed)

    def snapshot(self):
        with self._lock:
            samples = sorted(self._samples)
        if not samples:
            return {"count": 0, "p50_ms": None, "p95_ms": None, "p99_ms": None}
        def percentile(p):
            return samples[ceil(len(samples)*p)-1] / 1_000_000
        return {"count": len(samples), "p50_ms": percentile(.5),
                "p95_ms": percentile(.95), "p99_ms": percentile(.99)}
