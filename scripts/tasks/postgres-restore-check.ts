import "../load-runtime-env";
import { createWriteStream } from "node:fs";
import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { Readable } from "node:stream";
import { spawn } from "node:child_process";
import { GetObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { Client as PgClient } from "pg";
import { assertRestoreTargetIsIsolated } from "../../lib/backup-policy";
import { getEnv, requireEnv } from "../../lib/env";

const dryRun = process.argv.includes("--dry-run");

async function main() {
  const env = requireEnv(
    [
      "DATABASE_URL",
      "RESTORE_DATABASE_URL",
      "S3_BUCKET",
      "S3_REGION",
      "S3_ACCESS_KEY_ID",
      "S3_SECRET_ACCESS_KEY",
      "BACKUP_S3_KEY",
    ],
    "Postgres restore drill",
  );
  assertRestoreTargetIsIsolated(env.DATABASE_URL, env.RESTORE_DATABASE_URL);

  if (dryRun) {
    console.log(`Restore dry run ok: s3://${env.S3_BUCKET}/${env.BACKUP_S3_KEY}`);
    return;
  }

  const tempPath = join(tmpdir(), basename(env.BACKUP_S3_KEY));
  const s3 = new S3Client({
    region: env.S3_REGION,
    endpoint: getEnv("S3_ENDPOINT"),
    forcePathStyle: Boolean(getEnv("S3_ENDPOINT")),
    credentials: {
      accessKeyId: env.S3_ACCESS_KEY_ID,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY,
    },
  });
  const object = await s3.send(new GetObjectCommand({ Bucket: env.S3_BUCKET, Key: env.BACKUP_S3_KEY }));

  if (!object.Body) throw new Error("Backup object did not include a body.");
  await streamToFile(object.Body as Readable, tempPath);
  await run("pg_restore", ["--clean", "--if-exists", "--no-owner", "--no-acl", "--dbname", restoreDatabaseName(env.RESTORE_DATABASE_URL), tempPath], postgresEnv(env.RESTORE_DATABASE_URL));
  await verifyRequiredTables(env.RESTORE_DATABASE_URL);
  await rm(tempPath, { force: true });
  console.log(`Restore drill passed for s3://${env.S3_BUCKET}/${env.BACKUP_S3_KEY}`);
}

function restoreDatabaseName(databaseUrl: string) {
  return new URL(databaseUrl).pathname.replace(/^\/+/, "");
}

function postgresEnv(databaseUrl: string) {
  const url = new URL(databaseUrl);
  return {
    ...process.env,
    PGHOST: url.hostname,
    PGPORT: url.port || "5432",
    PGDATABASE: restoreDatabaseName(databaseUrl),
    PGUSER: decodeURIComponent(url.username),
    PGPASSWORD: decodeURIComponent(url.password),
    PGSSLMODE: url.searchParams.get("sslmode") || undefined,
  };
}

function run(command: string, args: string[], env: NodeJS.ProcessEnv) {
  return new Promise<void>((resolve, reject) => {
    const child = spawn(command, args, {
      env,
      stdio: ["ignore", "inherit", "pipe"],
      windowsHide: true,
    });
    let stderr = "";
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${command} exited with ${code}: ${stderr}`));
    });
  });
}

function streamToFile(stream: Readable, path: string) {
  return new Promise<void>((resolve, reject) => {
    const file = createWriteStream(path);
    stream.pipe(file);
    stream.on("error", reject);
    file.on("error", reject);
    file.on("finish", resolve);
  });
}

async function verifyRequiredTables(databaseUrl: string) {
  const ssl = /sslmode=(require|verify-full)/i.test(databaseUrl) ? { rejectUnauthorized: false } : undefined;
  const client = new PgClient({ connectionString: databaseUrl, ssl });
  await client.connect();
  const result = await client.query(`
    SELECT COUNT(*)::int AS present
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name IN ('Workspace', 'User', 'EvidenceDocument', 'AiJob', 'WebhookDelivery', 'EmailLog', 'MarketingLead')
  `);
  await client.end();

  const present = Number(result.rows[0]?.present || 0);
  if (present !== 7) {
    throw new Error(`Restore completed but required tables present: ${present}/7.`);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
