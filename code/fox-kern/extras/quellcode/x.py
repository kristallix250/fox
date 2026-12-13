# SPDX-License-Identifier: AGPL-3.0-or-later
# Copyright (c) 2026 SÆPHRiX
import asyncio
from x_runner import Priority, SecurityPolicy, TaskOrder, XOrchestrator, XWorker


async def analyze_chunk(payload: dict) -> dict:
    data = payload.get("items", [])
    return {"count": len(data), "summary": f"Verarbeitet: {len(data)} Elemente"}


async def route_node(payload: dict) -> dict:
    return {"target_node": payload.get("node", "local-x"), "status": "ready"}


async def main() -> None:
    policy = SecurityPolicy(
        allowed_actions=["analyze_chunk", "route_node"],
        max_concurrent_clones=6,
    )
    base_worker = XWorker(
        agent_id="x-core",
        handlers={
            "analyze_chunk": analyze_chunk,
            "route_node": route_node,
        },
    )
    orchestrator = XOrchestrator(base_worker=base_worker, policy=policy)

    orders = [
        TaskOrder(order_id="ord-1", intent="analyze_chunk", payload={"items": [1, 2, 3]}, priority=Priority.CRITICAL),
        TaskOrder(order_id="ord-2", intent="route_node", payload={"node": "hetzner-gpu-pool"}, priority=Priority.HIGH),
        TaskOrder(order_id="ord-3", intent="analyze_chunk", payload={"items": ["a", "b"]}, priority=Priority.NORMAL),
    ]

    receipts = await orchestrator.run_batch(orders, clone_count=3)
    for r in receipts:
        print(r.facade_summary, "|", r.output)


if __name__ == "__main__":
    asyncio.run(main())
