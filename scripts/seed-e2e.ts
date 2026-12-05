/**
 * Seeds the deterministic account the Playwright suite signs in as
 * (tests/e2e/global-setup.ts), plus a little realistic workspace data so
 * authenticated pages render against real rows instead of empty states.
 *
 * Idempotent: safe to re-run against the same database.
 * Local-only: refuses to run unless DATABASE_URL points at localhost, so this
 * can never be pointed at the hosted Neon database by accident.
 */
import { hash } from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const connectionString = process.env.DATABASE_URL ?? "";
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

const EMAIL = "audit@terravyr.io";
const PASSWORD = "Launch2026!";

async function main() {
  const url = process.env.DATABASE_URL ?? "";
  if (!/localhost|127\.0\.0\.1/.test(url)) {
    throw new Error(`Refusing to seed a non-local database: ${url.replace(/:[^:@]+@/, ":***@")}`);
  }

  // E2E signup tests exercise the actual limiter. Reset only the isolated
  // local test database between runs so repeated crawls do not throttle one
  // another before the browser coverage starts.
  await prisma.rateLimitWindow.deleteMany();

  let workspace = await prisma.workspace.findFirst({ where: { name: "Terravyr Audit" } });
  if (!workspace) {
    workspace = await prisma.workspace.create({
      data: { name: "Terravyr Audit", region: "Global", primaryCrop: "Coffee" },
    });
  }

  const passwordHash = await hash(PASSWORD, 12);
  const user = await prisma.user.upsert({
    where: { email: EMAIL },
    update: { passwordHash, emailVerified: new Date() },
    create: {
      email: EMAIL,
      name: "Audit Owner",
      passwordHash,
      emailVerified: new Date(),
    },
  });

  await prisma.membership.upsert({
    where: { userId_workspaceId: { userId: user.id, workspaceId: workspace.id } },
    update: { role: "OWNER" },
    create: { userId: user.id, workspaceId: workspace.id, role: "OWNER" },
  });

  const suppliers = [
    {
      name: "Riverbend Estates",
      country: "Brazil",
      commodity: "Coffee",
      risk: "High",
      status: "INVITED" as const,
      evidencePct: 12,
      region: "Minas Gerais",
    },
    {
      name: "Highland Collective",
      country: "Colombia",
      commodity: "Coffee",
      risk: "Low",
      status: "EVIDENCE_READY" as const,
      evidencePct: 88,
      region: "Huila",
    },
    {
      name: "Delta Palm",
      country: "Indonesia",
      commodity: "Palm oil",
      risk: "Critical",
      status: "REVIEW_NEEDED" as const,
      evidencePct: 40,
      region: "Riau",
    },
  ];

  for (const supplier of suppliers) {
    const existing = await prisma.supplier.findFirst({
      where: { workspaceId: workspace.id, name: supplier.name },
    });
    if (!existing) {
      await prisma.supplier.create({ data: { ...supplier, workspaceId: workspace.id } });
    }
  }

  const supplierCount = await prisma.supplier.count({ where: { workspaceId: workspace.id } });
  console.log(`seeded workspace="${workspace.name}" user=${user.email} suppliers=${supplierCount}`);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
