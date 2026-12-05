import asyncio
import json

import agent


def test_human_request_saves_context_and_offers_callback(monkeypatch):
    session = "handoff-open-test"
    agent.clear_session(session)
    monkeypatch.setattr(agent, "_support_is_open", lambda: True)
    saved = []
    monkeypatch.setattr(agent, "_save_handoff", lambda sid, reason, state: saved.append((sid, reason, state)) or {"id": "handoff-1"})
    reply = asyncio.run(agent.handle_turn(session, "Please let me speak to a human"))
    assert "7248970417" in reply
    assert "callback" in reply.lower()
    assert saved and saved[0][0] == session


def test_after_hours_callback_requires_confirmation(monkeypatch):
    session = "handoff-closed-test"
    agent.clear_session(session)
    monkeypatch.setattr(agent, "_support_is_open", lambda: False)
    created = []
    monkeypatch.setattr(agent, "request_human_handoff", lambda **kwargs: created.append(kwargs) or {"id": "after-hours-1"})

    async def conversation():
        assert "name" in (await agent.handle_turn(session, "I want to make a complaint")).lower()
        assert "phone" in (await agent.handle_turn(session, "Khushi Yadav")).lower()
        assert "time" in (await agent.handle_turn(session, "+91 9876543210")).lower()
        assert "callback" in (await agent.handle_turn(session, "Tomorrow after 10 AM")).lower()
        assert "saved" in (await agent.handle_turn(session, "Yes, please")).lower()

    asyncio.run(conversation())
    assert created and created[0]["name"] == "Khushi Yadav"
    assert created[0]["phone"] == "+91 9876543210"


def test_two_unclear_turns_start_handoff(monkeypatch):
    session = "handoff-unclear-test"
    agent.clear_session(session)
    monkeypatch.setattr(agent, "_support_is_open", lambda: False)

    async def unclear(*_args, **_kwargs):
        return {"content": "I didn't catch that. Could you repeat?", "tool_calls": []}

    monkeypatch.setattr(agent, "_completion", unclear)

    async def conversation():
        assert "repeat" in (await agent.handle_turn(session, "Book an appointment")).lower()
        reply = await agent.handle_turn(session, "Tomorrow morning")
        assert "name" in reply.lower()
        assert agent._MEMORY[session]["handoff_flow"]["reason"] == "Two consecutive unclear turns"

    asyncio.run(conversation())


def test_booking_tool_failure_still_returns_an_assistant_reply(monkeypatch):
    session = "tool-error-test"
    agent.clear_session(session)
    calls = 0

    async def completion(messages, _env, _language):
        nonlocal calls
        calls += 1
        if calls == 1:
            return {"content": None, "tool_calls": [{
                "id": "call-availability",
                "function": {"name": "check_availability", "arguments": json.dumps({"date": "2026-12-08"})},
            }]}
        return {"content": "The booking service is unavailable right now. I can try again shortly.", "tool_calls": []}

    def unavailable(**_kwargs):
        raise RuntimeError("temporary database outage")

    monkeypatch.setattr(agent, "_completion", completion)
    monkeypatch.setitem(agent._TOOLS, "check_availability", unavailable)
    reply = asyncio.run(agent.handle_turn(session, "Can you book me an appointment?"))

    assert "unavailable" in reply.lower()
    tool_result = next(row for row in agent._MEMORY[session]["messages"] if row.get("role") == "tool")
    assert "temporarily unavailable" in tool_result["content"]
