// Turns a verified token into "who is calling": user, company and role.
//
// The token is already checked (signature, audience, expiry) before this runs. What it gives us:
//   sub    = the user's id
//   org_id = the company they chose when they connected
// The ROLE is deliberately NOT taken from the token. We look it up in the database on every
// request, so if an admin removes or demotes someone, it takes effect on their very next call,
// even though their token is still valid for up to an hour.
import { ROLES, type Role } from "./auth";

export type Identity = { userId: string; orgId: string; role: Role };

export async function resolveIdentity(db: D1Database, claims: Record<string, unknown>): Promise<Identity | null> {
  const userId = claims.sub;
  const orgId = claims.org_id;
  if (typeof userId !== "string" || typeof orgId !== "string") return null;

  // Is this user still a member of that company, and with which role?
  const row = await db
    .prepare("SELECT role FROM member WHERE userId = ?1 AND organizationId = ?2 LIMIT 1")
    .bind(userId, orgId)
    .first<{ role: string }>();
  if (!row) return null;

  const role = ROLES.find((r) => r === row.role);
  return role ? { userId, orgId, role } : null;
}
