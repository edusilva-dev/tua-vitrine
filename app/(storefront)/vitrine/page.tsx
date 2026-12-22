import { redirect } from "next/navigation";
import { getOptionalAdminIdentity } from "@/lib/server/context";
import { getCurrentStore } from "@/modules/stores/server/service";

export const dynamic = "force-dynamic";

export default async function FixedStorePage() {
  const identity = await getOptionalAdminIdentity();

  if (!identity) redirect("/entrar?callbackURL=%2Fvitrine");

  const store = await getCurrentStore();

  if (store?.status !== "ACTIVE") redirect("/admin/onboarding");

  redirect(`/${store.slug}`);
}
