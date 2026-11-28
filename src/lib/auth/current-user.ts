import { UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";

type AuthenticatedIdentity = {
  id: string;
  email: string;
  name?: string | null;
};

export async function ensureAppUser(identity: AuthenticatedIdentity) {
  const email = identity.email.trim().toLowerCase();
  const name = identity.name?.trim() || email;

  if (!identity.id || !email) {
    throw new Error("A sessão autenticada não contém um identificador e e-mail válidos.");
  }

  return prisma.user.upsert({
    where: { id: identity.id },
    update: { email, name },
    create: {
      id: identity.id,
      email,
      name,
      role: UserRole.HOLDER,
    },
  });
}
