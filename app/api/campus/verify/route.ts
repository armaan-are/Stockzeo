import { consumeCampusVerification } from "@/lib/campus/account";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get("token") ?? "";

  if (!hasSupabaseConfig()) {
    return NextResponse.redirect(new URL("/login", url.origin));
  }

  const session = await createClient();
  const { data: { user } } = await session.auth.getUser();

  if (!user) {
    return NextResponse.redirect(
      new URL(`/login?next=${encodeURIComponent(`/api/campus/verify?token=${token}`)}`, url.origin)
    );
  }

  try {
    await consumeCampusVerification(createServiceClient(), user.id, token);
    return NextResponse.redirect(new URL("/settings?campus=verified", url.origin));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to verify campus.";
    return NextResponse.redirect(
      new URL(`/settings?campusError=${encodeURIComponent(message)}`, url.origin)
    );
  }
}
