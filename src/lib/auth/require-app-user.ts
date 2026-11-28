import { auth } from "@/lib/auth/server";
import { ensureAppUser } from "@/lib/auth/current-user";

export async function requireAppUser() {
  const { data: session } = await auth.getSession();
  if (!session?.user) return null;
  return ensureAppUser(session.user);
}
