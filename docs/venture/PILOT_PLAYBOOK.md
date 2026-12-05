# Terravyr customer validation playbook

**Stage:** Hypothesis only. Terravyr has no validated customers, paid pilots, or measured outcomes represented in this document.

## Initial segment hypothesis

Start with mid-market EU importers or exporters working in one commodity corridor, preferably coffee or cocoa. Interview compliance and sourcing operators who currently coordinate supplier identities, plot information, documents, and buyer requests across spreadsheets and email. Avoid expanding to multiple commodities until a specific buyer asks for it.

## Discovery interview plan

Recruit 15–20 operators through founder-led outreach, commodity associations, customs and compliance advisers, exporter/importer networks, and professional communities. Do not pitch the product during the first half of the interview. Ask for examples of actual recent work, with identifying details removed.

### Interview questions

1. Walk me through the last buyer or regulatory evidence request you handled.
2. What triggered it, who was involved, and what files or systems did you use?
3. Where did the process slow down or need rework? What caused that?
4. How do you connect a supplier to a plot, product, shipment, and document today?
5. What information is commonly missing or hard to verify?
6. How does a reviewer decide that a record is sufficient, and where is that decision stored?
7. What happens when evidence expires, a supplier does not respond, or a record changes?
8. Which output do buyers, auditors, or internal approvers actually reuse?
9. How often does this workflow happen, and which roles spend time on it?
10. What tools or consultants do you already pay for to handle this work?
11. What would make you trust a new workflow with one corridor? What would prevent it?
12. Who owns budget and approval for a paid evaluation?
13. If the workflow met your requirements, what would a reasonable paid pilot need to include?
14. What would make you stop using it after a pilot?

Record the job, current workaround, frequency, people involved, costs, buying process, and exact evidence of urgency. Keep observed facts separate from interpretation. Do not count compliments, wait-list signups, or demo attendance as willingness to pay.

## Pilot offer to test

Propose a 6–8 week, paid, single-corridor evaluation only after discovery confirms the problem and the technical/security review is complete. The draft scope could include one data import, a defined supplier cohort, human-reviewed evidence fields, weekly feedback sessions, and one export format. Agree measurable acceptance criteria, support boundaries, a fixed fee, and a renewal decision before onboarding.

The live preview supports controlled testing, and its configured PostgreSQL, storage, email, AI, and observability services pass health checks. It is not yet approved for live personal or supplier-confidential data. Before a real-data pilot, verify backup/restore and scheduled operations, review access isolation and retention/deletion, decide payments, and obtain legal review of the privacy notice, terms, and data-processing agreement. Until those gates are complete, use synthetic or redacted material only.

## Metrics to measure

- Time from import to first usable supplier record.
- Supplier response and required-field completion rates.
- Percentage of records with unresolved evidence gaps.
- Reviewer minutes per supplier or evidence packet.
- Repeat use by the same workspace each week.
- Support and onboarding hours per workspace.
- Pilot-to-paid renewal and willingness to refer another buyer.
- Gross margin after hosting, AI, data, support, and payment costs.

Set a baseline before the pilot. Compare the same corridor and work unit afterward. Do not claim time saved or compliance outcomes without customer-approved evidence and a defined measurement method.

## Decision gates

1. **Problem signal:** At least 10 of 15 interviewed operators independently describe a recurring, costly version of the same workflow.
2. **Buying signal:** Three target buyers agree to pay for a scoped pilot, not just test a free demo.
3. **Usage signal:** Pilot users return weekly without founder prompting and complete a core workflow.
4. **Value signal:** Customers confirm a measurable operational improvement and agree to continue or renew at a price that covers delivery cost.

If any gate fails, narrow the segment or workflow and repeat discovery before adding infrastructure or broadening the product.

## Outreach draft (do not send without review)

**Subject:** How does your team handle supplier evidence for one [commodity] corridor?

Hello [name],

I’m researching how [role/team] handles supplier, plot, and document evidence for [specific corridor]. I’m building Terravyr, an early prototype, and I’m looking for a short conversation to understand the current workflow and where it breaks down. This is research, not a claim that the product is production-ready or regulator-approved. I won’t ask you to share sensitive records.

Would you be open to a 20-minute conversation? If the problem is relevant, I can show a synthetic-data walkthrough afterward.

Thanks,
[founder]

