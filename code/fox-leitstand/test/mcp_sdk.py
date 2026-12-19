# SPDX-License-Identifier: AGPL-3.0-or-later
# Copyright (c) 2026 SÆPHRiX
import asyncio
from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

async def main():
    async with stdio_client(StdioServerParameters(command="node", args=["src/entry.mjs", "fox", "mcp"], env={})) as (fr, fw):
        async with ClientSession(fr, fw) as fox:
            init = await fox.initialize()
            assert init.serverInfo.name == "fox-local-tools"
            assert len((await fox.list_tools()).tools) == 7
            outcome = await fox.call_tool("fox_readiness_export", {"project": "Pruefung", "areas": [{"area": "design", "verified": True, "evidence": "kontrast-run"}]})
            assert not outcome.isError
            response = outcome.structuredContent
            rejected = await fox.call_tool("fox_gaming_frame_budget", {"fps": 60, "frame_ms": [-5]})
            assert rejected.isError
    async with stdio_client(StdioServerParameters(command="node", args=["src/entry.mjs", "marketing", "mcp"], env={})) as (mr, mw):
        async with ClientSession(mr, mw) as marketing:
            init = await marketing.initialize()
            assert init.serverInfo.name == "marketing-local-tools"
            assert len((await marketing.list_tools()).tools) == 18
            draft = await marketing.call_tool("marketing_campaign_brief", {
                "product": "Spiel", "audience": "Testgruppe", "goal": "Feedback",
                "readiness": {k: response[k] for k in ("payload", "sha256")},
                "claims": [{"id": "layout", "area": "design", "text": "Kontrast geprüft.", "source": "kontrast-run"}]
            })
            assert not draft.isError
            assert draft.structuredContent["claims_from_supplied_evidence"][0]["id"] == "layout"
            assert draft.structuredContent["published"] is False
    print("Offizielles MCP Python SDK: beide stdio-Server gestartet, Tools aufgelistet, Fox → Fox-Marketing und Eingabeablehnung geprüft.")

asyncio.run(main())
