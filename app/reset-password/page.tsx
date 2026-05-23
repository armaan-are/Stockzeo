import ResetPasswordForm from "@/app/reset-password/reset-password-form";
import { ContentContainer } from "@/components/content-container";
import logo from "@/images/logo.png";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function ResetPasswordPage() {
  if (!hasSupabaseConfig()) {
    redirect("/login?authError=missing-config");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(
      "/login?authError=Password%20reset%20link%20is%20invalid%20or%20expired.%20Request%20a%20new%20link."
    );
  }

  return (
    <main className="min-h-screen bg-[#f5f2ea] text-[#111913]">
      <section className="min-h-screen border-b border-[#d9ddcf] bg-[#101b2d] text-white">
        <ContentContainer className="grid min-h-screen gap-10 py-7 lg:grid-cols-[1fr_460px] lg:py-10" width="marketing">
          <div className="flex flex-col">
            <header className="flex items-center justify-between gap-5">
              <Link className="inline-flex items-center" href="/">
                <Image alt="StockZeo" className="h-auto w-40" priority src={logo} />
              </Link>
            </header>

            <div className="flex flex-1 flex-col justify-center py-12 lg:py-8">
              <h1 className="max-w-2xl text-4xl font-extrabold leading-[1.05] tracking-normal xl:text-5xl">
                Create a new password for your StockZeo account.
              </h1>
              <p className="mt-6 max-w-xl text-lg font-semibold leading-8 text-white/70">
                This page only opens after Supabase verifies your recovery link.
                If the link expires or has already been used, you will be sent
                back to sign in and request a new one.
              </p>
            </div>
          </div>

          <aside className="self-center rounded-md border border-white/10 bg-[#1C2333] p-5 text-white shadow-[0_24px_70px_rgba(0,0,0,0.24)] sm:p-6">
            <p className="text-sm font-extrabold text-white/52">StockZeo</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-normal">
              Reset password
            </h2>
            <p className="mt-4 text-sm font-semibold leading-6 text-white/58">
              Use a password you do not use anywhere else. We will end active
              sessions after the update so the new password is required next
              time.
            </p>

            <ResetPasswordForm />

            <p className="mt-5 text-xs font-semibold leading-5 text-white/42">
              Resetting password for {user.email ?? "your account"}.
            </p>
          </aside>
        </ContentContainer>
      </section>
    </main>
  );
}
