import { Card, CardContent } from "@/components/ui/card";
import { ShieldCheck, Layers, Users } from "lucide-react";

export default function AboutPage() {
  return (
    <main className="mx-auto max-w-4xl px-6 py-16 md:py-24">
      {/* Why */}
      <section>
        <div className="text-xs uppercase tracking-wider text-brand-600 dark:text-brand-300">
          Why Greenlight exists
        </div>
        <h1 className="mt-2 font-serif text-3xl md:text-4xl tracking-tight">
          Prior authorization is the most universally hated workflow in
          American medicine.
        </h1>
        <div className="mt-6 space-y-4 text-[color:var(--fg-muted)]">
          <p>
            The AMA's 2024 Prior Authorization Survey is brutal: 94% of
            physicians report care delays from prior auth, 33% have seen it
            lead to a serious adverse event, 24% to hospitalization. Doctors
            spend roughly 16 hours every week — two clinical days — pushing
            paper for procedures and medications they have already determined
            their patients need.
          </p>
          <p>
            Patients pay for it directly. Oncology delays kill people. Rural
            patients and Medicare Advantage seniors are hit hardest because
            the practices that serve them have the fewest billing staff.
            Insurers themselves don't want this — they're forced into it by
            their own utilization management vendors.
          </p>
          <p>
            Greenlight absorbs the toil. The system reads the payer policy,
            finds the evidence in the chart, retrieves the supporting
            literature, drafts the appeal, and verifies every claim against
            its source — so doctors can spend their afternoons on patients
            instead of paperwork, and small practices can survive without
            administrative collapse.
          </p>
        </div>
      </section>

      {/* What we do differently */}
      <section className="mt-16">
        <div className="text-xs uppercase tracking-wider text-brand-600 dark:text-brand-300">
          What we do differently
        </div>
        <h2 className="mt-2 font-serif text-2xl md:text-3xl tracking-tight">
          Three things we won't compromise on.
        </h2>

        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardContent className="space-y-3">
              <Layers className="h-5 w-5 text-brand-500" />
              <h3 className="text-sm font-semibold">
                Multi-agent, not a chatbot
              </h3>
              <p className="text-sm text-[color:var(--fg-muted)]">
                Five specialist agents, each with one job: read policy, extract
                clinical evidence, retrieve literature, draft, verify. Each is
                independently composable on Agentverse.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-3">
              <ShieldCheck className="h-5 w-5 text-brand-500" />
              <h3 className="text-sm font-semibold">
                Cited or it doesn't ship
              </h3>
              <p className="text-sm text-[color:var(--fg-muted)]">
                Every factual claim in the letter must trace to a span in the
                chart, the policy, or a peer-reviewed citation. If the verifier
                can't ground a claim, the letter is held — never sent silently.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-3">
              <Users className="h-5 w-5 text-brand-500" />
              <h3 className="text-sm font-semibold">
                Built for the people doing the work
              </h3>
              <p className="text-sm text-[color:var(--fg-muted)]">
                Doctors, medical assistants, and patients each see the same
                case from the angle that's useful to them. Permissions are
                explicit. Audit trail is the default.
              </p>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Who it's for */}
      <section className="mt-16">
        <div className="text-xs uppercase tracking-wider text-brand-600 dark:text-brand-300">
          Who it's for
        </div>
        <h2 className="mt-2 font-serif text-2xl md:text-3xl tracking-tight">
          Three views of the same case.
        </h2>

        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6 text-sm">
          <div>
            <h3 className="font-semibold">Doctors</h3>
            <p className="mt-2 text-[color:var(--fg-muted)]">
              Open the queue, see what's denied, send the appeal — or hand it
              back to your medical assistant with one click. Hours-saved
              counter on the dashboard.
            </p>
          </div>
          <div>
            <h3 className="font-semibold">Medical assistants</h3>
            <p className="mt-2 text-[color:var(--fg-muted)]">
              Drafts arrive pre-cited. Edit, mark ready for doctor review,
              move on. Every claim has a hover-to-source pointer; you can
              fact-check the whole letter in under a minute.
            </p>
          </div>
          <div>
            <h3 className="font-semibold">Patients</h3>
            <p className="mt-2 text-[color:var(--fg-muted)]">
              See the status of your appeal in plain language. No medical
              jargon dump, no surprise inbox messages — just where things
              stand and what's happening next.
            </p>
          </div>
        </div>
      </section>

      {/* Team */}
      <section className="mt-16">
        <div className="text-xs uppercase tracking-wider text-brand-600 dark:text-brand-300">
          The team
        </div>
        <Card className="mt-4">
          <CardContent>
            <p className="text-sm">
              Built at LA Hacks 2026 by Rishabh Chhabra, Aafreen Nazimuddin,
              and Ainesh Basu — University of Illinois Urbana-Champaign.
            </p>
            <p className="mt-2 text-xs text-[color:var(--fg-muted)]">
              Catalyst for Care track. Multi-agent on Agentverse.
              MongoDB Atlas Vector Search for the literature retriever. Built
              with Claude Code throughout.
            </p>
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
