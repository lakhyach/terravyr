# Terravyr: business assessment

**Assessment date:** 4 December 2026  
**Status:** Product hypothesis; no customer validation or revenue has been provided.

## Recommendation

Treat Terravyr as a portfolio project while running a time-boxed customer-validation pilot. Do not yet treat it as a proven, full-time startup. The workflow addresses a real and time-sensitive compliance problem, but the current app, pricing page, and feature breadth are not evidence of product-market fit, regulatory acceptance, or paying demand.

Move toward a business only after securing at least three paid design partners in one commodity corridor, demonstrating recurring use after onboarding, and proving that customers will renew at a price that covers support, data, infrastructure, and sales costs.

## Initial customer and problem hypothesis

- **Buyer:** Mid-market EU importers or operators handling one EUDR commodity, initially coffee or cocoa, with many upstream suppliers and limited internal compliance operations.
- **Users:** Compliance leads, procurement operators, supplier managers, and supplier contacts who submit source and plot information.
- **Pain hypothesis:** Supplier, plot, product, and evidence data arrive in fragmented formats. Teams need repeatable collection, review, risk follow-up, and records they can retrieve when challenged.
- **Initial promise:** Coordinate supplier data intake and human-reviewed evidence decisions for one commodity corridor. Do not promise that software itself certifies legal compliance or that a generated report is an official due-diligence statement.

The European Commission describes due diligence as demonstrating that covered products are deforestation-free and legally produced, with product details and plot geolocation in a digital statement. It currently lists application from 30 December 2026 for medium and large operators and 30 June 2027 for most micro and small operators. Those dates create urgency, while the regulation’s past amendments make a one-deadline business risky. [European Commission EUDR page](https://environment.ec.europa.eu/topics/forests/eu-deforestation-regulation-eudr_en) · [Regulation (EU) 2025/2650](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32025R2650)

## Product wedge and competitive position

The codebase already presents supplier portals, plot records, evidence, risk workflows, reporting, AI assistance, integrations, and enterprise controls. That breadth is a useful showcase, but it is too broad for a first go-to-market motion. Established alternatives already promote supplier data collection, plot/geolocation checks, risk assessment, DDS workflows, and ERP integration. [osapiens EUDR](https://osapiens.com/en/solutions/supplier-intelligence/eudr) · [Kuehne+Nagel EUDR platform](https://www.kuehne-nagel.com/services/customs-clearance/eudr-compliance-platform)

Potential wedge to test: a lower-friction supplier evidence workflow for one under-served corridor, with CSV/GeoJSON imports, validation, supplier follow-up, review history, and exportable audit evidence. That is a hypothesis, not a proven moat. Avoid competing on generic “AI compliance” or a 3D digital twin unless buyers show that it changes their procurement decision.

## Pricing and validation

The app currently shows plans at $49, $179, and $599 per workspace per month. A competitor advertises early-access plans at €103.20 and €479.20 per month; its page says scope is confirmed before payment, so use it only as a directional public benchmark. [Terravyr pricing implementation](../../lib/billing-plans.ts) · [EUDR.io pricing](https://eudr.io/pricing)

Test willingness to pay with a paid, 6–8 week pilot. Quote a fixed setup fee plus a monthly workspace fee; vary supplier-volume limits and onboarding support. Interview 15–20 target buyers, then seek three paid pilots. Track time to first usable supplier record, supplier completion rate, unresolved data gaps, reviewer time saved, weekly active workspaces, and pilot-to-renewal conversion. Do not count demo requests or free trials as traction.

Illustrative revenue arithmetic only: 5 customers at $179/month is $895 MRR; 20 is $3,580 MRR; 50 is $8,950 MRR. These are not forecasts and exclude churn, taxes, payment fees, customer support, data licensing, AI usage, hosting, and founder sales time. Measure gross margin and onboarding hours during pilots before claiming profitability.

## Go-to-market experiment

1. Pick one commodity and one buyer profile; recruit through direct founder outreach, customs/compliance advisers, commodity associations, and exporter/importer networks.
2. Offer a paid “one corridor readiness” pilot using the customer’s real supplier records, with clear data handling and no legal certification claim.
3. Start with managed onboarding. Observe where data is missing, who must approve it, and which outputs buyers actually reuse.
4. Convert repeatable work into product. Defer unrelated verticals, broad ESG positioning, and expensive enterprise integrations until a buyer asks and pays.

## Main risks and gates

- **Regulation changes or date movement:** Keep the product useful for supplier due diligence and evidence management beyond a single deadline; re-check official guidance before each release.
- **Strong incumbents:** Win on a narrow workflow, regional supplier usability, implementation speed, or price only if pilot evidence supports the advantage.
- **Trust and legal exposure:** Make provenance, uncertainty, human approval, retention, and audit trails visible. Avoid “certified compliant” claims without an independent basis.
- **Unvalidated operations:** The portfolio deployment now has healthy PostgreSQL, storage, email, AI, and observability checks. Commercial use still needs verified backup/restore and scheduled-job operations, incident ownership, privacy/retention review, and design-partner validation.
- **Revenue and unit economics:** Do not scale sales spend until paid pilots renew and delivery costs are known.

## Decision gate

Keep it portfolio-first until three paid pilots, at least two renewals or explicit purchase commitments, repeat weekly use, and an acceptable gross margin have been observed. If those signals appear, focus a startup around the narrow winning workflow. If not, retain it as a strong engineering/product showcase and use the research to choose a better validated niche.
