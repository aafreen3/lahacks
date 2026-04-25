"""Orchestrator Agent.

Entry point for the appeal pipeline. Coordinates the five specialist agents
and exposes the ASI:One chat protocol for discoverability.
"""

from uagents import Agent, Context
from shared.models import AppealRequest, AppealResponse


agent = Agent(name="orchestrator")


@agent.on_message(model=AppealRequest)
async def handle_appeal(ctx: Context, sender: str, msg: AppealRequest) -> None:
    ctx.logger.info("Received appeal request — starting pipeline")
    # TODO: coordinate Policy Reader → Clinical Extractor → Literature Retriever
    #       → Letter Drafter → Verifier, then return final letter
    response = AppealResponse(letter="", verified=False, audit_trail=[])
    await ctx.send(sender, response)


if __name__ == "__main__":
    agent.run()
