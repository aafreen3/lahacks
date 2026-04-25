"""Policy Reader Agent.

Reads payer policy PDFs/URLs and extracts structured coverage criteria
with source spans for a given treatment.
"""

from uagents import Agent, Context
from shared.models import PolicyReaderRequest, PolicyReaderResponse


agent = Agent(name="policy_reader")


@agent.on_message(model=PolicyReaderRequest)
async def handle_policy_request(ctx: Context, sender: str, msg: PolicyReaderRequest) -> None:
    ctx.logger.info(f"Received policy request for treatment: {msg.treatment_name}")
    # TODO: implement policy parsing and criteria extraction
    response = PolicyReaderResponse(criteria=[], raw_text="")
    await ctx.send(sender, response)


if __name__ == "__main__":
    agent.run()
