export function backupObjectKey(prefix: string | undefined, date = new Date()) {
  const normalizedPrefix = (prefix || "backups/postgres").replace(/^\/+|\/+$/g, "");
  const iso = date.toISOString();
  const yyyy = iso.slice(0, 4);
  const mm = iso.slice(5, 7);
  const dd = iso.slice(8, 10);
  const stamp = iso.replace(/[-:.]/g, "");

  return `${normalizedPrefix}/${yyyy}/${mm}/${dd}/terravyr-postgres-${stamp}.dump`;
}

export function backupRetentionDays(value: string | undefined) {
  if (!value) return 30;
  const days = Number(value);
  if (!Number.isInteger(days) || days < 1) {
    throw new Error("BACKUP_RETENTION_DAYS must be an integer of at least 1.");
  }

  return days;
}

export function assertRestoreTargetIsIsolated(productionDatabaseUrl: string, restoreDatabaseUrl: string) {
  const production = normalizedDatabaseTarget(productionDatabaseUrl);
  const restore = normalizedDatabaseTarget(restoreDatabaseUrl);

  if (production === restore) {
    throw new Error("RESTORE_DATABASE_URL must not match DATABASE_URL.");
  }
}

function normalizedDatabaseTarget(value: string) {
  const url = new URL(value);
  return `${url.hostname.toLowerCase()}:${url.port || "5432"}/${url.pathname.replace(/^\/+/, "")}`;
}
