import { cookies } from "next/headers";
import { JWT_COOKIE_NAME } from "@/lib/auth-constants";
import { verifyAccessToken } from "@/lib/jwt";
import { prisma } from "@/lib/prisma";
import { SITE_NAME } from "@/lib/seo";

/** The client shown on problem reports in the ZeoFex Workspace. */
export const CLIENT_NAME = SITE_NAME;

/** The signed-in CMS admin, or null. Used to say who sent a problem report. */
export async function currentAdmin(): Promise<{ id: string; name: string; role: string } | null> {
  const token = (await cookies()).get(JWT_COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    const p = await verifyAccessToken(token);
    // The report must still go out when the database is the thing that is down.
    const user = await prisma.adminUser.findUnique({ where: { id: p.sub }, select: { name: true } }).catch(() => null);
    return { id: p.sub, name: user?.name || p.email, role: "CMS admin" };
  } catch {
    return null;
  }
}
