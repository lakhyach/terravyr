import "../load-runtime-env";
import { createHash } from "node:crypto";
import { createReadStream, statSync } from "node:fs";
import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { spawn } from "node:child_process";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { backupObjectKey, backupRetentionDays } from "../../lib/backup-policy";
import { getEnv, requireEnv } from "../../lib/env";

const dryRun = process.argv.includes("--dry-run");

async function main() {
  const env = requireEnv(
    ["DATABASE_URL", "S3_BUCKET", "S3_REGION", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY"],
    "Postgres backup",
  );
  const retentionDays = backupRetentionDays(getEnv("BACKUP_RETENTION_DAYS"));
  const key = backupObjectKey(getEnv("BACKUP_PREFIX"));

  if (dryRun) {
    console.log(`Backup dry run ok: s3://${env.S3_BUCKET}/${key}; retention=${retentionDays}d`);
    return;
  }

  const tempPath = join(tmpdir(), basename(key));
  await run("pg_dump", ["--format=custom", "--no-owner", "--no-acl", "--file", tempPath], postgresEnv(env.DATABASE_URL));
  const checksum = await sha256File(tempPath);
  const s3 = new S3Client({
    region: env.S3_REGION,
    endpoint: getEnv("S3_ENDPOINT"),
    forcePathStyle: Boolean(getEnv("S3_ENDPOINT")),
    credentials: {
      accessKeyId: env.S3_ACCESS_KEY_ID,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY,
    },
  });

  await s3.send(
    new PutObjectCommand({
      Bucket: env.S3_BUCKET,
      Key: key,
      Body: createReadStream(tempPath),
      ContentType: "application/vnd.postgresql.dump",
      Metadata: {
        sha256: checksum,
        retentionDays: String(retentionDays),
        createdBy: "terravyr-postgres-backup",
      },
    }),
  );
  await rm(tempPath, { force: true });
  console.log(`Backup uploaded: s3://${env.S3_BUCKET}/${key} sha256=${checksum}`);
}

function postgresEnv(databaseUrl: string) {
  const url = new URL(databaseUrl);
  return {
    ...process.env,
    PGHOST: url.hostname,
    PGPORT: url.port || "5432",
    PGDATABASE: url.pathname.replace(/^\/+/, ""),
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

async function sha256File(path: string) {
  const hash = createHash("sha256");
  const stream = createReadStream(path);
  await new Promise<void>((resolve, reject) => {
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("error", reject);
    stream.on("end", resolve);
  });
  const size = statSync(path).size;
  if (size <= 0) throw new Error("Backup file is empty.");
  return hash.digest("hex");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
