DELETE FROM "UsageEvent"
WHERE category = 'export'
  AND "workspaceId" = (
    SELECT m."workspaceId"
    FROM "Membership" m
    JOIN "User" u ON u.id = m."userId"
    WHERE u.email = 'admin@forestguardsolutions.io'
    LIMIT 1
  )
  AND "createdAt" >= date_trunc('month', NOW() AT TIME ZONE 'UTC');
