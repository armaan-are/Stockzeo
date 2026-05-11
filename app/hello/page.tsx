import { logout } from "@/app/auth/actions";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function HelloPage() {
  if (!hasSupabaseConfig()) {
    redirect("/login");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  return (
    <main className="min-h-screen bg-black px-6 py-10 text-white">
      <div className="mx-auto max-w-3xl">
        <div className="mb-8 flex items-center justify-between gap-4">
          <h1 className="text-3xl font-semibold tracking-tight">Hello</h1>
          <form action={logout}>
            <button
              className="rounded-full border border-white/15 px-4 py-2 text-sm font-medium text-zinc-200 transition hover:bg-white/10"
              type="submit"
            >
              Logout
            </button>
          </form>
        </div>

        <pre className="overflow-auto rounded-2xl border border-white/10 bg-zinc-950 p-5 text-sm leading-6 text-zinc-200">
          {JSON.stringify(user, null, 2)}
        </pre>
      </div>
    </main>
  );
}
