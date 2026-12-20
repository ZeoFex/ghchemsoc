import { cookies } from "next/headers";
import { JWT_COOKIE_NAME } from "@/lib/auth-constants";
import { verifyAccessToken } from "@/lib/jwt";

/** The signed-in CMS admin, or null. Used to label problem reports. */
export async function currentAdmin(): Promise<{ id: string; name: string } | null> {
  const token = (await cookies()).get(JWT_COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    const p = await verifyAccessToken(token);
    return { id: p.sub, name: `CMS admin ${p.email}` };
  } catch {
    return null;
  }
}
