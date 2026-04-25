"""Verifier Agent.

Takes the letter's factual claims and all source materials, and produces
a per-claim grounded/ungrounded verdict. Refuses to ship if any claim
is ungrounded.
"""

from uagents import Agent, Context
from shared.models import VerifierRequest, VerifierResponse


agent = Agent(name="verifier")


@agent.on_message(model=VerifierRequest)
async def handle_verify_request(ctx: Context, sender: str, msg: VerifierRequest) -> None:
    ctx.logger.info("Received verification request")
    # TODO: implement claim verification against source materials
    response = VerifierResponse(verdicts=[], all_grounded=False)
    await ctx.send(sender, response)


if __name__ == "__main__":
    agent.run()
