"""Interactive local CLI smoke test: python backend/test_agent_cli.py"""
from __future__ import annotations

import asyncio
import uuid

from agent import handle_turn


async def main() -> None:
    session_id = f"cli-{uuid.uuid4()}"
    print("Kavi CLI. Type 'quit' to end.")
    while True:
        text = input("You: ").strip()
        if text.lower() in {"quit", "exit"}:
            break
        try:
            print("Kavi:", await handle_turn(session_id, text))
        except Exception as exc:
            print("Kavi:", str(exc))


if __name__ == "__main__":
    asyncio.run(main())
