"""Letter Drafter Agent.

Takes coverage criteria, evidence map, citations, and denial reason,
and produces a draft appeal letter along with a list of factual claims it makes.
"""

from uagents import Agent, Context
from shared.models import LetterDraftRequest, LetterDraftResponse


agent = Agent(name="letter_drafter")


@agent.on_message(model=LetterDraftRequest)
async def handle_draft_request(ctx: Context, sender: str, msg: LetterDraftRequest) -> None:
    ctx.logger.info("Received letter draft request")
    # TODO: implement letter drafting with Claude
    response = LetterDraftResponse(letter="", claims=[])
    await ctx.send(sender, response)


if __name__ == "__main__":
    agent.run()
