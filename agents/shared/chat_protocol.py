"""ASI:One chat protocol helpers.

Exposes ``register_chat_protocol(agent, handler)`` to wire the standard
uAgents chat protocol onto any agent.  The orchestrator uses this to be
discoverable via ASI:One chat.

Protocol reference (verified April 2026):
  - Import: ``uagents_core.contrib.protocols.chat``
  - Classes: ChatMessage, ChatAcknowledgement, TextContent, EndSessionContent
  - Spec object: ``chat_protocol_spec``
  - Registration: ``agent.include(proto, publish_manifest=True)``
"""

from __future__ import annotations

from typing import Awaitable, Callable, Optional

from uagents import Agent, Context, Protocol
from uagents_core.contrib.protocols.chat import (
    ChatAcknowledgement,
    ChatMessage,
    EndSessionContent,
    TextContent,
    chat_protocol_spec,
)

# Type alias for the user-supplied handler.
# It receives the extracted text and returns the response text.
ChatHandler = Callable[[Context, str, str], Awaitable[str]]


def register_chat_protocol(
    agent: Agent,
    handler: Optional[ChatHandler] = None,
) -> Protocol:
    """Create a chat protocol, wire handlers, and include it on *agent*.

    Parameters
    ----------
    agent : Agent
        The uAgents Agent instance.
    handler : ChatHandler | None
        ``async def handler(ctx, sender, text) -> str`` that produces a
        reply for an incoming text message.  If ``None``, a default echo
        handler is used (useful for integration testing).

    Returns
    -------
    Protocol
        The protocol instance, in case the caller needs to add more
        handlers.
    """
    proto = Protocol(spec=chat_protocol_spec)

    async def _default_handler(ctx: Context, sender: str, text: str) -> str:
        return f"Echo: {text}"

    _handler = handler or _default_handler

    @proto.on_message(ChatMessage)  # type: ignore[arg-type]
    async def handle_chat_message(
        ctx: Context, sender: str, msg: ChatMessage
    ) -> None:
        # Acknowledge receipt immediately
        await ctx.send(sender, ChatAcknowledgement(message_id=msg.message_id))

        # Extract text content from the message
        for item in msg.content:
            if isinstance(item, TextContent):
                reply_text = await _handler(ctx, sender, item.text)

                response = ChatMessage(
                    content=[
                        TextContent(text=reply_text),
                        EndSessionContent(),
                    ]
                )
                await ctx.send(sender, response)
                return

    @proto.on_message(ChatAcknowledgement)  # type: ignore[arg-type]
    async def handle_ack(
        ctx: Context, sender: str, msg: ChatAcknowledgement
    ) -> None:
        ctx.logger.info(f"Message {msg.message_id} acknowledged by {sender}")

    agent.include(proto, publish_manifest=True)
    return proto


# ═══════════════════════════════════════════════════════════════
#  Smoke test
# ═══════════════════════════════════════════════════════════════

if __name__ == "__main__":
    print("chat_protocol.py smoke test")
    print("=" * 50)

    # Verify imports resolve
    print(f"  ChatMessage:          {ChatMessage}")
    print(f"  ChatAcknowledgement:  {ChatAcknowledgement}")
    print(f"  TextContent:          {TextContent}")
    print(f"  EndSessionContent:    {EndSessionContent}")
    print(f"  chat_protocol_spec:   {chat_protocol_spec}")

    # Verify we can create a protocol from the spec
    proto = Protocol(spec=chat_protocol_spec)
    print(f"  Protocol created:     {proto}")

    # Verify register_chat_protocol wires onto an agent without error
    test_agent = Agent(name="chat-protocol-smoke-test")
    returned_proto = register_chat_protocol(test_agent)
    print(f"  Registered on agent:  {test_agent.name}")
    print(f"  Protocol returned:    {returned_proto is not None}")

    print("\nAll smoke tests passed.")
