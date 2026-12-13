# SPDX-License-Identifier: AGPL-3.0-or-later
# Copyright (c) 2026 SÆPHRiX
import asyncio
import shlex
from x_runner import Priority, SecurityPolicy, TaskOrder, XOrchestrator, XWorker


async def handle_chunk(payload: dict) -> dict:
    await asyncio.sleep(0.05)
    items = payload.get("items", [])
    return {"count": len(items), "preview": items[:5]}


async def handle_node(payload: dict) -> dict:
    await asyncio.sleep(0.05)
    return {"node": payload.get("node", "local-x"), "routed": True}


def parse_command(line: str, default_clones: int) -> tuple[list[TaskOrder], int, bool]:
    parts = shlex.split(line)
    if not parts:
        return [], default_clones, False

    cmd = parts[0].lower()
    dry = "--dry" in parts
    clean_parts = [p for p in parts[1:] if p != "--dry"]

    if cmd == "clones" and clean_parts:
        return [], max(1, int(clean_parts[0])), False

    if cmd == "node":
        target = clean_parts[0] if clean_parts else "local-x"
        order = TaskOrder(
            order_id="cmd-node",
            intent="route_node",
            payload={"node": target},
            priority=Priority.HIGH,
            dry_run=dry,
        )
        return [order], default_clones, False

    items = clean_parts if clean_parts else ["ping"]
    order = TaskOrder(
        order_id="cmd-chunk",
        intent="analyze_chunk",
        payload={"items": items},
        priority=Priority.CRITICAL,
        dry_run=dry,
    )
    return [order], default_clones, False


async def repl() -> None:
    policy = SecurityPolicy(
        allowed_actions=["analyze_chunk", "route_node"],
        max_concurrent_clones=8,
    )
    worker = XWorker(
        agent_id="x-core",
        handlers={
            "analyze_chunk": handle_chunk,
            "route_node": handle_node,
        },
    )
    orchestrator = XOrchestrator(base_worker=worker, policy=policy)
    clone_count = 3

    print("X bereit. Befehle: chunk <a b ...> [--dry] | node <ziel> [--dry] | clones <n> | exit")
    while True:
        try:
            line = await asyncio.to_thread(input, "X> ")
        except (EOFError, KeyboardInterrupt):
            print("\nBeendet.")
            break

        stripped = line.strip()
        if not stripped:
            continue
        if stripped.lower() in ("exit", "quit"):
            print("Beendet.")
            break

        try:
            orders, clone_count, _ = parse_command(stripped, clone_count)
            if not orders:
                print(f"Aktive Klone: {clone_count}")
                continue
            receipts = await orchestrator.run_batch(orders, clone_count=clone_count)
            for r in receipts:
                print(r.facade_summary, "|", r.output)
        except Exception as exc:
            print(f"Fehler: {exc}")


if __name__ == "__main__":
    asyncio.run(repl())
