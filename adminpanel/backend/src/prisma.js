const { PrismaClient } = require('@prisma/client');

// Cap Prisma pool size so Aiven free/small Postgres never hits P2037 ("remaining connection slots are reserved").
function buildDatabaseUrl(rawUrl) {
  if (!rawUrl) return undefined;
  try {
    const parsed = new URL(rawUrl);
    const desired = String(process.env.DB_CONNECTION_LIMIT || '3');
    const existing = Number(parsed.searchParams.get('connection_limit'));
    if (!existing || existing > Number(desired)) {
      parsed.searchParams.set('connection_limit', desired);
    }
    if (!parsed.searchParams.has('pool_timeout')) {
      parsed.searchParams.set('pool_timeout', '20');
    }
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

const datasourceUrl = buildDatabaseUrl(process.env.DATABASE_URL);
const prisma = datasourceUrl
  ? new PrismaClient({ datasources: { db: { url: datasourceUrl } } })
  : new PrismaClient();

module.exports = prisma;
