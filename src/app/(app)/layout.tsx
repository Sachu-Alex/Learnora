import { redirect } from "next/navigation";
import { serverSupabase } from "@/lib/supabase-server";
import { DataProvider } from "@/components/data-provider";
import { Shell } from "@/components/shell";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const sb = await serverSupabase();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect("/login");
  return (
    <DataProvider userId={user.id} email={user.email ?? ""}>
      <Shell>{children}</Shell>
    </DataProvider>
  );
}
