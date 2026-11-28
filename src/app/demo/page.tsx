import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";
import { ensureAppUser } from "@/lib/auth/current-user";
import DashboardClient from "../DashboardClient";

export const dynamic = "force-dynamic";

export default async function DemoPage() {
  const { data: session } = await auth.getSession();
  if (!session?.user) redirect("/auth/sign-in");
  await ensureAppUser(session.user);
  return <DashboardClient />;
}
