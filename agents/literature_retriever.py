"""Literature Retriever Agent.

Given a treatment and diagnosis, retrieves curated supporting citations
from PubMed and clinical guidelines.
"""

from uagents import Agent, Context
from shared.models import LiteratureRequest, LiteratureResponse


agent = Agent(name="literature_retriever")


@agent.on_message(model=LiteratureRequest)
async def handle_literature_request(ctx: Context, sender: str, msg: LiteratureRequest) -> None:
    ctx.logger.info(f"Received literature request for {msg.treatment} / {msg.diagnosis}")
    # TODO: implement citation retrieval (PubMed, guidelines, Atlas Vector Search)
    response = LiteratureResponse(citations=[])
    await ctx.send(sender, response)


if __name__ == "__main__":
    agent.run()
