"""Clinical Extractor Agent.

Takes a patient chart (FHIR-lite JSON) and a list of coverage criteria,
and produces a per-criterion evidence map with chart pointers.
"""

from uagents import Agent, Context
from shared.models import ClinicalExtractorRequest, ClinicalExtractorResponse


agent = Agent(name="clinical_extractor")


@agent.on_message(model=ClinicalExtractorRequest)
async def handle_clinical_request(ctx: Context, sender: str, msg: ClinicalExtractorRequest) -> None:
    ctx.logger.info("Received clinical extraction request")
    # TODO: implement chart parsing and evidence mapping
    response = ClinicalExtractorResponse(evidence_map=[])
    await ctx.send(sender, response)


if __name__ == "__main__":
    agent.run()
