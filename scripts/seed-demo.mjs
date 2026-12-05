/**
 * Terravyr local synthetic-data seed script
 *
 * Creates two fictional sample workspaces:
 *  - Account A: GreenLeaf Coffee Co. (Free Trial — small coffee exporter)
 *  - Account B: ForestGuard Solutions (Paid Growth — enterprise customer)
 *
 * Usage: node scripts/seed-demo.mjs
 */

import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { createHash } from "crypto";
import { hash } from "bcryptjs";
import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) throw new Error("DATABASE_URL not set in .env.local");

let databaseHost;
try {
  databaseHost = new URL(DATABASE_URL).hostname;
} catch {
  throw new Error("DATABASE_URL must be a valid local PostgreSQL URL.");
}
if (!["localhost", "127.0.0.1", "::1"].includes(databaseHost)) {
  throw new Error("Refusing to seed a hosted database. This script is for isolated local development only.");
}

const adapter = new PrismaPg({ connectionString: DATABASE_URL, max: 2 });
const prisma = new PrismaClient({ adapter });

// ─── Helpers ─────────────────────────────────────────────────────────────────
function sha256(input) {
  return createHash("sha256").update(input).digest("hex");
}

function daysAgo(n) {
  return new Date(Date.now() - n * 86_400_000);
}

function daysFromNow(n) {
  return new Date(Date.now() + n * 86_400_000);
}

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// ─── Constants ────────────────────────────────────────────────────────────────
const PASSWORD = "SecurePass2026!";
const PASSWORD_HASH = await hash(PASSWORD, 12);

// ─── Account A — GreenLeaf Coffee Co. (Free Trial) ───────────────────────────
async function seedAccountA() {
  console.log("\n▶ Seeding Account A: GreenLeaf Coffee Co. (Free Trial)...");

  const email = "sarah.mensah@greenleafcoffee.com";
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log("  Account A already exists, skipping creation.");
    const membership = await prisma.membership.findFirst({
      where: { userId: existing.id },
      include: { workspace: true },
    });
    return { userId: existing.id, workspaceId: membership?.workspaceId ?? "" };
  }

  const userId = crypto.randomUUID();
  const workspaceId = crypto.randomUUID();
  const trialEnd = daysFromNow(7);

  await prisma.$transaction([
    prisma.user.create({
      data: {
        id: userId,
        name: "Sarah Mensah",
        email,
        passwordHash: PASSWORD_HASH,
        emailVerified: daysAgo(10),
        bio: "Sustainability Lead at GreenLeaf Coffee. Focused on EUDR compliance.",
        timezone: "Africa/Accra",
        language: "en",
      },
    }),
    prisma.workspace.create({
      data: {
        id: workspaceId,
        name: "GreenLeaf Coffee Co.",
        primaryCrop: "Coffee",
        region: "West Africa",
        readiness: 62,
        brandName: "GreenLeaf Coffee Co.",
        brandDomain: "greenleafcoffee.com",
        retentionPolicy: "Evidence retained for 7 years per EUDR Article 9 requirements.",
      },
    }),
    prisma.membership.create({
      data: { userId, workspaceId, role: "OWNER" },
    }),
    prisma.subscription.create({
      data: {
        workspaceId,
        plan: "trial",
        status: "trialing",
        currentPeriodEnd: trialEnd,
      },
    }),
  ]);

  // Add 2 more team members
  const member2Id = crypto.randomUUID();
  const member3Id = crypto.randomUUID();
  await prisma.$transaction([
    prisma.user.create({
      data: {
        id: member2Id,
        name: "Kwame Asante",
        email: "kwame.asante@greenleafcoffee.com",
        passwordHash: PASSWORD_HASH,
        emailVerified: daysAgo(8),
        bio: "Field Procurement Officer",
        timezone: "Africa/Accra",
      },
    }),
    prisma.membership.create({ data: { userId: member2Id, workspaceId, role: "ANALYST" } }),
    prisma.user.create({
      data: {
        id: member3Id,
        name: "Yaa Osei",
        email: "yaa.osei@greenleafcoffee.com",
        passwordHash: PASSWORD_HASH,
        emailVerified: daysAgo(5),
        bio: "Compliance Documentation Specialist",
        timezone: "Africa/Accra",
      },
    }),
    prisma.membership.create({ data: { userId: member3Id, workspaceId, role: "ANALYST" } }),
  ]);

  // Suppliers
  const suppliers = [
    { name: "Abokobi Estates Ltd.", country: "GH", commodity: "Coffee", status: "EVIDENCE_READY", risk: "Low", region: "Eastern Region", evidencePct: 87 },
    { name: "Brong Ahafo Coffee Collective", country: "GH", commodity: "Coffee", status: "REVIEW_NEEDED", risk: "Medium", region: "Bono Region", evidencePct: 54 },
    { name: "Mt. Afadjato Growers Co-op", country: "GH", commodity: "Coffee", status: "EVIDENCE_READY", risk: "Low", region: "Volta Region", evidencePct: 91 },
    { name: "Denkyira Premium Beans Ltd.", country: "GH", commodity: "Coffee", status: "INVITED", risk: "High", region: "Central Region", evidencePct: 12 },
    { name: "Ashanti Gold Coffee Farm", country: "GH", commodity: "Coffee", status: "EVIDENCE_READY", risk: "Low", region: "Ashanti Region", evidencePct: 78 },
  ];

  const supplierIds = [];
  for (const s of suppliers) {
    const sid = crypto.randomUUID();
    supplierIds.push(sid);
    await prisma.supplier.create({
      data: {
        id: sid,
        workspaceId,
        name: s.name,
        country: s.country,
        commodity: s.commodity,
        status: s.status,
        risk: s.risk,
        region: s.region,
        notes: `Supplier onboarded via EUDR compliance program. Primary contact verified.`,
        evidencePct: s.evidencePct,
        createdAt: daysAgo(randInt(20, 60)),
      },
    });
  }

  // Plots (3-5 per supplier)
  const plotData = [
    { lat: 6.4281, lon: -0.3744, crop: "Coffee", ha: 12.4, risk: "Low" },
    { lat: 7.9472, lon: -1.0232, crop: "Coffee", ha: 8.7, risk: "Medium" },
    { lat: 7.0488, lon: 0.4839, crop: "Coffee", ha: 15.2, risk: "Low" },
    { lat: 5.7744, lon: -1.7832, crop: "Coffee", ha: 22.1, risk: "Low" },
    { lat: 6.6885, lon: -1.6244, crop: "Coffee", ha: 9.3, risk: "High" },
    { lat: 7.3420, lon: -2.3282, crop: "Coffee", ha: 11.8, risk: "Low" },
    { lat: 6.0403, lon: -0.2291, crop: "Coffee", ha: 7.6, risk: "Medium" },
    { lat: 7.8442, lon: -0.9833, crop: "Coffee", ha: 18.4, risk: "Low" },
    { lat: 6.2118, lon: -1.3192, crop: "Coffee", ha: 14.9, risk: "Low" },
    { lat: 5.9490, lon: -2.0103, crop: "Coffee", ha: 10.2, risk: "Medium" },
  ];

  const plotIds = [];
  for (let i = 0; i < supplierIds.length; i++) {
    const numPlots = randInt(2, 3);
    for (let j = 0; j < numPlots; j++) {
      const p = plotData[(i * 3 + j) % plotData.length];
      const plotId = crypto.randomUUID();
      plotIds.push(plotId);
      await prisma.plot.create({
        data: {
          id: plotId,
          workspaceId,
          supplierId: supplierIds[i],
          externalId: `GLF-PLOT-${String(i * 3 + j + 1).padStart(4, "0")}`,
          crop: p.crop,
          latitude: p.lat + (Math.random() - 0.5) * 0.01,
          longitude: p.lon + (Math.random() - 0.5) * 0.01,
          hectares: p.ha,
          deforestationRisk: p.risk,
          evidenceStatus: j === 0 ? "validated" : "uploaded",
          createdAt: daysAgo(randInt(15, 55)),
        },
      });
    }
  }

  // Evidence documents
  const evidenceTypes = ["Forest Risk Assessment", "Land Title Certificate", "Due Diligence Declaration", "Satellite Imagery Report", "Chain of Custody Certificate"];
  const docIds = [];
  for (let i = 0; i < 12; i++) {
    const sid = supplierIds[i % supplierIds.length];
    const status = i < 7 ? "EXTRACTED" : i < 10 ? "VALIDATED" : "NEEDS_REVIEW";
    const confidence = status === "VALIDATED" ? randInt(88, 97) : status === "EXTRACTED" ? randInt(70, 87) : randInt(45, 69);
    const docId = crypto.randomUUID();
    docIds.push(docId);
    await prisma.evidenceDocument.create({
      data: {
        id: docId,
        workspaceId,
        supplierId: sid,
        title: `${evidenceTypes[i % evidenceTypes.length]} — ${suppliers[i % suppliers.length].name}`,
        type: evidenceTypes[i % evidenceTypes.length].toLowerCase().replace(/ /g, "_"),
        storageUrl: null,
        rawText: generateEvidenceText(suppliers[i % suppliers.length].name, evidenceTypes[i % evidenceTypes.length]),
        status,
        confidence,
        extraction: status !== "UPLOADED" ? generateExtractionData(suppliers[i % suppliers.length]) : null,
        createdAt: daysAgo(randInt(5, 45)),
      },
    });
  }

  // AI Jobs
  for (let i = 0; i < 8; i++) {
    const done = i < 6;
    await prisma.aiJob.create({
      data: {
        workspaceId,
        type: "evidence_extraction",
        status: done ? "completed" : i === 6 ? "processing" : "queued",
        modelRoute: "openai/gpt-4.1-mini",
        promptVersion: "v3",
        inputHash: sha256(`greenleaf-job-${i}`),
        confidence: done ? randInt(72, 96) : null,
        costCents: done ? randInt(4, 18) : 0,
        result: done ? { extractedFields: 14, flags: i < 3 ? [] : ["coordinates_approximate"] } : null,
        createdAt: daysAgo(randInt(1, 30)),
      },
    });
  }

  // Reports
  const reportId1 = crypto.randomUUID();
  const reportId2 = crypto.randomUUID();
  await prisma.$transaction([
    prisma.report.create({
      data: {
        id: reportId1,
        workspaceId,
        title: "Q2 2026 EUDR Compliance Summary — GreenLeaf Coffee Co.",
        type: "eudr_compliance",
        status: "ready",
        payload: {
          generatedAt: daysAgo(3).toISOString(),
          supplierCount: 5,
          plotCount: 12,
          documentsValidated: 9,
          overallReadiness: 62,
          flags: ["3 plots require updated satellite imagery", "1 supplier missing land title"],
          eudrArticle9: { compliant: 3, pending: 1, nonCompliant: 1 },
        },
        createdAt: daysAgo(3),
      },
    }),
    prisma.report.create({
      data: {
        id: reportId2,
        workspaceId,
        title: "Ashanti Region Due Diligence Pack — April 2026",
        type: "due_diligence",
        status: "ready",
        payload: {
          generatedAt: daysAgo(14).toISOString(),
          supplierCount: 2,
          plotCount: 5,
          documentsValidated: 6,
          overallReadiness: 78,
          region: "Ashanti Region",
          eudrArticle9: { compliant: 2, pending: 0, nonCompliant: 0 },
        },
        createdAt: daysAgo(14),
      },
    }),
  ]);

  // Review Packets
  const reviewToken = crypto.randomUUID().replaceAll("-", "");
  await prisma.reviewPacket.create({
    data: {
      workspaceId,
      reportId: reportId1,
      audienceRole: "buyer",
      recipientEmail: "compliance@europeanroaster.eu",
      title: "GreenLeaf Coffee — Q2 EUDR Due Diligence Package",
      tokenHash: sha256(reviewToken),
      status: "active",
      reviewStatus: "pending",
      expiresAt: daysFromNow(30),
      createdById: userId,
      createdAt: daysAgo(2),
    },
  });

  // Notifications
  const notifications = [
    { title: "AI Extraction Complete", body: "Evidence document 'Forest Risk Assessment — Abokobi Estates Ltd.' has been extracted with 94% confidence." },
    { title: "Supplier Evidence Ready", body: "Mt. Afadjato Growers Co-op has submitted all required EUDR documentation." },
    { title: "Review Packet Viewed", body: "Your compliance package has been opened by compliance@europeanroaster.eu." },
    { title: "Trial Expires in 7 Days", body: "Your free trial ends on " + trialEnd.toLocaleDateString() + ". Upgrade to continue full access." },
    { title: "Plot Risk Alert", body: "Ashanti Gold Coffee Farm — 1 plot flagged as high deforestation risk. Review required." },
  ];
  for (let i = 0; i < notifications.length; i++) {
    await prisma.notification.create({
      data: {
        workspaceId,
        title: notifications[i].title,
        body: notifications[i].body,
        read: i > 2,
        createdAt: daysAgo(i),
      },
    });
  }

  // Audit logs
  const auditActions = [
    { action: "supplier.created", entity: "supplier", meta: { name: "Abokobi Estates Ltd." } },
    { action: "evidence.uploaded", entity: "evidence_document", meta: { title: "Forest Risk Assessment" } },
    { action: "ai.extraction.completed", entity: "ai_job", meta: { confidence: 94 } },
    { action: "report.generated", entity: "report", meta: { type: "eudr_compliance" } },
    { action: "review_packet.created", entity: "review_packet", meta: { recipient: "compliance@europeanroaster.eu" } },
    { action: "member.invited", entity: "membership", meta: { email: "kwame.asante@greenleafcoffee.com", role: "ANALYST" } },
    { action: "supplier.created", entity: "supplier", meta: { name: "Denkyira Premium Beans Ltd." } },
    { action: "evidence.uploaded", entity: "evidence_document", meta: { title: "Land Title Certificate" } },
    { action: "plot.created", entity: "plot", meta: { externalId: "GLF-PLOT-0001" } },
    { action: "workspace.settings.updated", entity: "workspace", meta: { field: "retentionPolicy" } },
  ];
  for (let i = 0; i < auditActions.length; i++) {
    await prisma.auditLog.create({
      data: {
        workspaceId,
        userId,
        action: auditActions[i].action,
        entity: auditActions[i].entity,
        metadata: auditActions[i].meta,
        createdAt: daysAgo(i * 2 + 1),
      },
    });
  }

  // Usage events
  await prisma.usageEvent.createMany({
    data: Array.from({ length: 20 }, (_, i) => ({
      workspaceId,
      category: ["ai_credit", "upload_files", "export", "api_call"][i % 4],
      units: randInt(1, 10),
      createdAt: daysAgo(i),
    })),
  });

  // Supplier portal request
  const portalToken = crypto.randomUUID().replaceAll("-", "");
  await prisma.supplierPortalRequest.create({
    data: {
      workspaceId,
      supplierId: supplierIds[3],
      token: portalToken,
      tokenHash: sha256(portalToken),
      supplierName: "Denkyira Premium Beans Ltd.",
      supplierEmail: "admin@denkyiracoffee.com",
      recipientName: "Kofi Asante",
      status: "pending",
      progress: 0,
      expiresAt: daysFromNow(14),
    },
  });

  console.log("  ✓ Account A created:", email);
  console.log("  ✓ Password:", PASSWORD);
  return { userId, workspaceId };
}

// ─── Account B — ForestGuard Solutions (Paid Growth Plan) ─────────────────────
async function seedAccountB() {
  console.log("\n▶ Seeding Account B: ForestGuard Solutions (Paid Growth)...");

  const email = "admin@forestguardsolutions.io";
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log("  Account B already exists, skipping creation.");
    const membership = await prisma.membership.findFirst({
      where: { userId: existing.id },
      include: { workspace: true },
    });
    return { userId: existing.id, workspaceId: membership?.workspaceId ?? "" };
  }

  const userId = crypto.randomUUID();
  const workspaceId = crypto.randomUUID();
  const periodEnd = daysFromNow(22);

  await prisma.$transaction([
    prisma.user.create({
      data: {
        id: userId,
        name: "Marcus Lindström",
        email,
        passwordHash: PASSWORD_HASH,
        emailVerified: daysAgo(45),
        bio: "Head of Supply Chain Compliance, ForestGuard Solutions. Managing 200+ supplier relationships across SE Asia.",
        timezone: "Europe/Stockholm",
        language: "en",
      },
    }),
    prisma.workspace.create({
      data: {
        id: workspaceId,
        name: "ForestGuard Solutions",
        primaryCrop: "Palm Oil",
        region: "Southeast Asia",
        readiness: 84,
        brandName: "ForestGuard Solutions",
        brandDomain: "forestguardsolutions.io",
        retentionPolicy: "Evidence retained for 10 years per EUDR and CSRD Article requirements.",
        stripeCustomerId: "cus_demo_forestguard_" + workspaceId.slice(0, 8),
      },
    }),
    prisma.membership.create({
      data: { userId, workspaceId, role: "OWNER" },
    }),
    prisma.subscription.create({
      data: {
        workspaceId,
        plan: "growth",
        status: "active",
        stripeSubscriptionId: "sub_demo_" + workspaceId.slice(0, 12),
        currentPeriodEnd: periodEnd,
        provider: "stripe",
        cadence: "monthly",
      },
    }),
  ]);

  // Additional team members
  const teamMembers = [
    { name: "Priya Nair", email: "priya.nair@forestguardsolutions.io", role: "ADMIN", bio: "EUDR Compliance Manager", tz: "Asia/Kolkata" },
    { name: "Budi Santoso", email: "budi.santoso@forestguardsolutions.io", role: "ANALYST", bio: "Field Verification Specialist — Indonesia", tz: "Asia/Jakarta" },
    { name: "Aisha Rahman", email: "aisha.rahman@forestguardsolutions.io", role: "ANALYST", bio: "Satellite Imagery Analyst", tz: "Asia/Kuala_Lumpur" },
    { name: "Tom Fischer", email: "tom.fischer@forestguardsolutions.io", role: "VIEWER", bio: "Legal & Regulatory Affairs", tz: "Europe/Berlin" },
  ];

  const memberIds = [];
  for (const m of teamMembers) {
    const mid = crypto.randomUUID();
    memberIds.push(mid);
    await prisma.user.create({
      data: {
        id: mid,
        name: m.name,
        email: m.email,
        passwordHash: PASSWORD_HASH,
        emailVerified: daysAgo(randInt(5, 40)),
        bio: m.bio,
        timezone: m.tz,
      },
    });
    await prisma.membership.create({ data: { userId: mid, workspaceId, role: m.role } });
  }

  // Suppliers — Southeast Asia palm oil
  const supplierData = [
    { name: "Kalimantan Sustainable Palms PT", country: "ID", commodity: "Palm Oil", status: "EVIDENCE_READY", risk: "Low", region: "East Kalimantan", evidencePct: 95 },
    { name: "Sabah Green Estates Sdn Bhd", country: "MY", commodity: "Palm Oil", status: "EVIDENCE_READY", risk: "Low", region: "Sabah", evidencePct: 98 },
    { name: "Sumatra Highland Agro", country: "ID", commodity: "Palm Oil", status: "EVIDENCE_READY", risk: "Medium", region: "North Sumatra", evidencePct: 82 },
    { name: "Thailand Bio Crops Co.", country: "TH", commodity: "Palm Oil", status: "REVIEW_NEEDED", risk: "Medium", region: "Krabi Province", evidencePct: 67 },
    { name: "Borneo Conservation Farm", country: "MY", commodity: "Palm Oil", status: "EVIDENCE_READY", risk: "Low", region: "Sarawak", evidencePct: 91 },
    { name: "Papua Green Plantations", country: "ID", commodity: "Palm Oil", status: "INVITED", risk: "High", region: "West Papua", evidencePct: 18 },
    { name: "Johore Premium Agri", country: "MY", commodity: "Palm Oil", status: "EVIDENCE_READY", risk: "Low", region: "Johor", evidencePct: 88 },
    { name: "Riau Sustainable Estates", country: "ID", commodity: "Palm Oil", status: "REVIEW_NEEDED", risk: "High", region: "Riau", evidencePct: 41 },
  ];

  const supplierIds = [];
  for (const s of supplierData) {
    const sid = crypto.randomUUID();
    supplierIds.push(sid);
    await prisma.supplier.create({
      data: {
        id: sid,
        workspaceId,
        name: s.name,
        country: s.country,
        commodity: s.commodity,
        status: s.status,
        risk: s.risk,
        region: s.region,
        notes: `Certified RSPO member. Geo-tagged plots available. Annual audit completed ${daysAgo(60).toLocaleDateString()}.`,
        evidencePct: s.evidencePct,
        createdAt: daysAgo(randInt(15, 90)),
      },
    });
  }

  // Plots — realistic coordinates for SE Asia palm oil
  const plotCoordinates = [
    { lat: 0.5387, lon: 117.1432, ha: 45.2, risk: "Low" },
    { lat: 1.2328, lon: 116.8243, ha: 38.7, risk: "Low" },
    { lat: 5.9788, lon: 117.8884, ha: 22.4, risk: "Low" },
    { lat: 6.0038, lon: 116.1149, ha: 31.8, risk: "Low" },
    { lat: 3.1412, lon: 99.3211, ha: 28.6, risk: "Medium" },
    { lat: 2.8932, lon: 99.7103, ha: 19.4, risk: "Medium" },
    { lat: 8.0731, lon: 99.1452, ha: 15.8, risk: "Medium" },
    { lat: 7.8392, lon: 98.8841, ha: 24.3, risk: "High" },
    { lat: 1.5521, lon: 110.3592, ha: 52.1, risk: "Low" },
    { lat: 1.2903, lon: 110.4121, ha: 41.7, risk: "Low" },
    { lat: 1.5530, lon: 103.7738, ha: 33.9, risk: "Low" },
    { lat: 0.9201, lon: 104.0489, ha: 27.2, risk: "High" },
    { lat: 0.5328, lon: 101.9231, ha: 18.4, risk: "High" },
    { lat: 0.4012, lon: 101.5492, ha: 21.8, risk: "Medium" },
    { lat: -3.7432, lon: 133.2912, ha: 64.1, risk: "High" },
  ];

  const plotIds = [];
  let plotIndex = 0;
  for (let i = 0; i < supplierIds.length; i++) {
    const numPlots = i < 4 ? randInt(3, 4) : randInt(1, 3);
    for (let j = 0; j < numPlots; j++) {
      const p = plotCoordinates[plotIndex % plotCoordinates.length];
      plotIndex++;
      const plotId = crypto.randomUUID();
      plotIds.push(plotId);
      await prisma.plot.create({
        data: {
          id: plotId,
          workspaceId,
          supplierId: supplierIds[i],
          externalId: `FGS-PLOT-${String(plotIndex).padStart(4, "0")}`,
          crop: "Palm Oil",
          latitude: p.lat + (Math.random() - 0.5) * 0.005,
          longitude: p.lon + (Math.random() - 0.5) * 0.005,
          hectares: p.ha,
          deforestationRisk: p.risk,
          evidenceStatus: j === 0 ? "validated" : "uploaded",
          createdAt: daysAgo(randInt(10, 80)),
        },
      });
    }
  }

  // Evidence documents (20 documents)
  const evTypes = [
    "Forest Risk Assessment",
    "RSPO Certification",
    "Land Concession Document",
    "Satellite Imagery Analysis",
    "Chain of Custody Certificate",
    "Due Diligence Declaration",
    "Deforestation Risk Report",
    "Geo-coordinate Verification",
  ];
  const docStatuses = ["VALIDATED", "VALIDATED", "EXTRACTED", "VALIDATED", "EXTRACTED", "NEEDS_REVIEW", "VALIDATED", "EXTRACTED"];
  const docIds = [];
  for (let i = 0; i < 20; i++) {
    const sid = supplierIds[i % supplierIds.length];
    const type = evTypes[i % evTypes.length];
    const status = docStatuses[i % docStatuses.length];
    const confidence = status === "VALIDATED" ? randInt(89, 99) : status === "EXTRACTED" ? randInt(73, 88) : randInt(48, 72);
    const docId = crypto.randomUUID();
    docIds.push(docId);
    await prisma.evidenceDocument.create({
      data: {
        id: docId,
        workspaceId,
        supplierId: sid,
        title: `${type} — ${supplierData[i % supplierData.length].name}`,
        type: type.toLowerCase().replace(/ /g, "_"),
        rawText: generateEvidenceText(supplierData[i % supplierData.length].name, type),
        status,
        confidence,
        extraction: status !== "UPLOADED" ? generateExtractionData(supplierData[i % supplierData.length]) : null,
        createdAt: daysAgo(randInt(3, 70)),
      },
    });
  }

  // AI Jobs
  for (let i = 0; i < 15; i++) {
    const done = i < 13;
    await prisma.aiJob.create({
      data: {
        workspaceId,
        type: "evidence_extraction",
        status: done ? "completed" : i === 13 ? "processing" : "queued",
        modelRoute: "openai/gpt-4.1-mini",
        promptVersion: "v3",
        inputHash: sha256(`forestguard-job-${i}`),
        confidence: done ? randInt(75, 99) : null,
        costCents: done ? randInt(6, 24) : 0,
        result: done ? { extractedFields: randInt(11, 18), flags: i < 8 ? [] : ["coordinates_approximate"] } : null,
        createdAt: daysAgo(randInt(1, 60)),
      },
    });
  }

  // Reports
  const reportIds = [];
  const reportTitles = [
    { title: "Q2 2026 EUDR Full Compliance Audit — ForestGuard Solutions", type: "eudr_compliance", readiness: 84 },
    { title: "Indonesia Portfolio Due Diligence Pack — June 2026", type: "due_diligence", readiness: 89 },
    { title: "Malaysia Operations Compliance Summary", type: "eudr_compliance", readiness: 94 },
    { title: "High-Risk Supplier Remediation Report — June 2026", type: "risk_assessment", readiness: 52 },
  ];
  for (let i = 0; i < reportTitles.length; i++) {
    const rid = crypto.randomUUID();
    reportIds.push(rid);
    await prisma.report.create({
      data: {
        id: rid,
        workspaceId,
        title: reportTitles[i].title,
        type: reportTitles[i].type,
        status: "ready",
        payload: {
          generatedAt: daysAgo(i * 5 + 1).toISOString(),
          supplierCount: randInt(3, 8),
          plotCount: randInt(8, 20),
          documentsValidated: randInt(10, 18),
          overallReadiness: reportTitles[i].readiness,
          eudrArticle9: {
            compliant: randInt(4, 6),
            pending: randInt(0, 2),
            nonCompliant: i === 3 ? randInt(1, 2) : 0,
          },
        },
        createdAt: daysAgo(i * 5 + 1),
      },
    });
  }

  // Review Packets
  const reviewRecipients = [
    { email: "procurement@heinemann-group.de", role: "buyer", reportIdx: 0 },
    { email: "compliance@sainsburys.co.uk", role: "buyer", reportIdx: 1 },
    { email: "auditor@rina-certification.com", role: "auditor", reportIdx: 2 },
  ];
  for (const rr of reviewRecipients) {
    const tok = crypto.randomUUID().replaceAll("-", "");
    await prisma.reviewPacket.create({
      data: {
        workspaceId,
        reportId: reportIds[rr.reportIdx],
        audienceRole: rr.role,
        recipientEmail: rr.email,
        title: `ForestGuard Solutions — ${reportTitles[rr.reportIdx].title}`,
        tokenHash: sha256(tok),
        status: "active",
        reviewStatus: rr.reportIdx === 2 ? "approved" : "pending",
        decision: rr.reportIdx === 2 ? "approved" : null,
        notes: rr.reportIdx === 2 ? "All documentation verified. EUDR Article 9 requirements met." : null,
        expiresAt: daysFromNow(60),
        viewedAt: rr.reportIdx > 0 ? daysAgo(randInt(1, 5)) : null,
        createdById: userId,
        createdAt: daysAgo(rr.reportIdx * 6 + 2),
      },
    });
  }

  // Compliance exports
  await prisma.complianceExport.create({
    data: {
      workspaceId,
      format: "eudr_xml",
      reportId: reportIds[0],
      payload: {
        exportType: "EUDR_DDS",
        referenceNumber: "EUDR-FGS-2026-Q2-001",
        submissionDate: daysAgo(1).toISOString(),
        operatorName: "ForestGuard Solutions",
        commodityHSCode: "1511.10",
        suppliersIncluded: 6,
        plotsIncluded: 18,
      },
      generatedAt: daysAgo(1),
    },
  });

  // API Token
  const apiSecret = `tvyr_live_${crypto.randomUUID().replaceAll("-", "")}${crypto.randomUUID().replaceAll("-", "")}`;
  const apiHashedKey = sha256(apiSecret);
  const apiPrefix = apiSecret.slice(0, 13);
  await prisma.apiKey.create({
    data: {
      workspaceId,
      name: "Production Integration — Heinemann ERP",
      prefix: apiPrefix,
      hashedKey: apiHashedKey,
      scopes: ["suppliers:read", "plots:read", "evidence:read", "reports:read"],
      lastUsedAt: daysAgo(1),
    },
  });

  // Webhook
  const whSecret = `whsec_${crypto.randomUUID().replaceAll("-", "")}${crypto.randomUUID().replaceAll("-", "")}`;
  const whSecretHash = sha256(whSecret);
  await prisma.webhookEndpoint.create({
    data: {
      workspaceId,
      url: "https://erp.heinemann-group.de/webhooks/terravyr",
      events: ["evidence.extracted", "report.exported", "supplier.status_changed"],
      secretHash: whSecretHash,
      secretEncrypted: whSecret, // simplified for seed
      status: "active",
      lastDeliveryAt: daysAgo(1),
    },
  });

  // Notifications
  const notifs = [
    { title: "Report Ready for Review", body: "Q2 2026 EUDR Full Compliance Audit has been generated and is ready for distribution.", read: false },
    { title: "Supplier Compliance Updated", body: "Kalimantan Sustainable Palms PT achieved 95% evidence completion.", read: false },
    { title: "Review Packet Approved", body: "Auditor from RINA Certification has approved the Malaysia Operations Compliance Summary.", read: false },
    { title: "AI Extraction Completed", body: "15 evidence documents processed. Average confidence: 88%. 2 items flagged for review.", read: true },
    { title: "Webhook Delivery Confirmed", body: "EUDR report notification delivered to Heinemann ERP integration.", read: true },
    { title: "New Team Member Joined", body: "Tom Fischer has accepted the invitation and joined as Viewer.", read: true },
    { title: "Plan Usage Alert", body: "You have used 82% of your monthly AI extraction credits. Upgrade to Scale for unlimited access.", read: false },
  ];
  for (let i = 0; i < notifs.length; i++) {
    await prisma.notification.create({
      data: {
        workspaceId,
        title: notifs[i].title,
        body: notifs[i].body,
        read: notifs[i].read,
        createdAt: daysAgo(i),
      },
    });
  }

  // Audit logs
  const auditActions = [
    { action: "workspace.created", entity: "workspace" },
    { action: "supplier.created", entity: "supplier", meta: { name: "Kalimantan Sustainable Palms PT" } },
    { action: "api_token.created", entity: "api_key", meta: { name: "Production Integration — Heinemann ERP" } },
    { action: "webhook.created", entity: "webhook_endpoint", meta: { url: "https://erp.heinemann-group.de/webhooks/terravyr" } },
    { action: "evidence.uploaded", entity: "evidence_document", meta: { count: 20 } },
    { action: "ai.extraction.batch_completed", entity: "ai_job", meta: { count: 13, avgConfidence: 88 } },
    { action: "report.generated", entity: "report", meta: { type: "eudr_compliance" } },
    { action: "review_packet.created", entity: "review_packet", meta: { recipient: "procurement@heinemann-group.de" } },
    { action: "compliance.export.generated", entity: "compliance_export", meta: { format: "eudr_xml" } },
    { action: "member.invited", entity: "membership", meta: { email: "budi.santoso@forestguardsolutions.io" } },
    { action: "member.role_changed", entity: "membership", meta: { email: "priya.nair@forestguardsolutions.io", role: "ADMIN" } },
    { action: "subscription.upgraded", entity: "subscription", meta: { from: "trial", to: "growth" } },
    { action: "review_packet.approved", entity: "review_packet", meta: { by: "auditor@rina-certification.com" } },
    { action: "plot.created", entity: "plot", meta: { count: plotIndex } },
    { action: "supplier.status_changed", entity: "supplier", meta: { name: "Papua Green Plantations", status: "INVITED" } },
  ];
  for (let i = 0; i < auditActions.length; i++) {
    await prisma.auditLog.create({
      data: {
        workspaceId,
        userId: i % 3 === 0 ? userId : memberIds[i % memberIds.length],
        action: auditActions[i].action,
        entity: auditActions[i].entity,
        metadata: auditActions[i].meta ?? {},
        createdAt: daysAgo(i * 3 + 1),
      },
    });
  }

  // Usage events
  await prisma.usageEvent.createMany({
    data: Array.from({ length: 40 }, (_, i) => ({
      workspaceId,
      category: ["ai_credit", "upload_files", "export", "api_call"][i % 4],
      units: randInt(2, 20),
      createdAt: daysAgo(Math.floor(i / 2)),
    })),
  });

  // Customer lifecycle event
  await prisma.customerLifecycleEvent.create({
    data: {
      workspaceId,
      event: "subscription_activated",
      metadata: { plan: "growth", provider: "stripe", mrr: 179 },
      createdAt: daysAgo(22),
    },
  });

  console.log("  ✓ Account B created:", email);
  console.log("  ✓ Password:", PASSWORD);
  return { userId, workspaceId };
}

// ─── Evidence text helpers ────────────────────────────────────────────────────
function generateEvidenceText(supplierName, docType) {
  const templates = {
    "Forest Risk Assessment": `FOREST RISK ASSESSMENT REPORT\n\nSupplier: ${supplierName}\nAssessment Date: ${new Date().toLocaleDateString()}\nAssessing Body: BV Bureau Veritas Environmental Services\n\nExecutive Summary:\nThis assessment evaluates the deforestation risk associated with land used by ${supplierName} for agricultural production. Based on satellite imagery analysis (Sentinel-2, 10m resolution), field verification reports, and review of national land registry data, the assessed parcels demonstrate compliance with EUDR Article 3(1)(a) requirements.\n\nKey Findings:\n- No deforestation detected post December 31, 2020 reference date\n- All geo-referenced plots confirmed within legal land concession boundaries\n- Forest cover maintained at 98.2% of original 2010 baseline\n- Biodiversity corridor protections in place\n- Supply chain chain-of-custody fully traceable to point of origin\n\nGeo-coordinates verified against Hansen Global Forest Watch dataset v1.11.\n\nConclusion: LOW RISK — Suitable for EU market entry under EUDR regulations.`,
    "Land Title Certificate": `LAND TITLE CERTIFICATE\n\nIssued to: ${supplierName}\nTitle Reference: LTC-2023-${Math.floor(Math.random() * 9000 + 1000)}\nRegistered Owner: ${supplierName}\nTotal Area: ${(Math.random() * 50 + 10).toFixed(1)} hectares\n\nThis certificate confirms legal ownership of agricultural land parcels as registered with the National Land Registry. All parcels were legally acquired prior to the EUDR reference date of December 31, 2020. The title is free from encumbrances and disputes.\n\nCertified by: National Land Registration Authority\nCertification Date: ${new Date().toLocaleDateString()}`,
    "RSPO Certification": `RSPO MEMBERSHIP AND CERTIFICATION CONFIRMATION\n\nThis confirms that ${supplierName} is a current member of the Roundtable on Sustainable Palm Oil (RSPO) and holds certification under:\n\nCertification Standard: RSPO Principles and Criteria 2018\nCertificate Number: RSPO-CERT-${Math.floor(Math.random() * 900000 + 100000)}\nScope: Cultivation and Primary Processing\nCertification Body: SGS\nIssue Date: ${daysAgo(180).toLocaleDateString()}\nExpiry Date: ${daysFromNow(180).toLocaleDateString()}\n\nAll certified sites maintain No Deforestation, No Peat, No Exploitation (NDPE) commitments.`,
    default: `EVIDENCE DOCUMENT\n\nDocument Type: ${docType}\nSupplier: ${supplierName}\nDocument Date: ${new Date().toLocaleDateString()}\n\nThis document certifies that ${supplierName} meets the requirements outlined under EU Regulation 2023/1115 (EUDR) Article 3 for the supply of agricultural commodities to the European Union.\n\nAll geo-referenced plots have been verified using approved satellite imagery sources. Supply chain traceability is confirmed to plot level. No deforestation has been detected after the reference date of December 31, 2020.\n\nDocument Reference: DOC-${Math.floor(Math.random() * 90000 + 10000)}\nIssuing Authority: International Sustainability Compliance Authority`,
  };
  return templates[docType] ?? templates.default;
}

function generateExtractionData(supplier) {
  return {
    supplier_name: supplier.name,
    country: supplier.country,
    commodity: supplier.commodity,
    deforestation_free: true,
    reference_date_compliant: true,
    geo_coordinates_provided: true,
    plots_verified: randInt(2, 6),
    confidence_score: randInt(72, 99),
    flags: [],
    eudr_article_3: { compliant: true, evidence_type: "direct" },
    extracted_at: new Date().toISOString(),
  };
}

// ─── Main ─────────────────────────────────────────────────────────────────────
console.log("═".repeat(60));
console.log("Terravyr Local Synthetic Data Seed");
console.log("═".repeat(60));

try {
  await seedAccountA();
  await seedAccountB();

  console.log("\n" + "═".repeat(60));
  console.log("✓ SEED COMPLETE");
  console.log("═".repeat(60));
  console.log("\n📋 LOGIN CREDENTIALS:\n");
  console.log("Account A — GreenLeaf Coffee Co. (Free Trial)");
  console.log("  URL:      http://localhost:3000/signin");
  console.log("  Email:    sarah.mensah@greenleafcoffee.com");
  console.log("  Password: " + PASSWORD);
  console.log("\nAccount B — ForestGuard Solutions (Paid Growth)");
  console.log("  URL:      http://localhost:3000/signin");
  console.log("  Email:    admin@forestguardsolutions.io");
  console.log("  Password: " + PASSWORD);
  console.log("\n" + "═".repeat(60));
} catch (err) {
  console.error("Seed failed:", err);
  process.exit(1);
} finally {
  await prisma.$disconnect();
}
