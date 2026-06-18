import { apiOk } from "@/lib/api/responses";
import { guardMutation, readJsonBody, requireSupabaseUser, routeError } from "@/lib/api/guards";
import { GUEST_ACCOUNT_REQUIRED_MESSAGE, isAnonymousUser } from "@/lib/auth/guest";
import { createAppUrl, getRequestAppOrigin } from "@/lib/app-url";
import { createCampusVerificationRequest, getCampusStatus } from "@/lib/campus/account";
import { createPasswordResetRequest } from "@/lib/security/password-reset";
import { getPasswordValidationMessage } from "@/lib/security/password";
import { createServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";

type SettingsMutation = {
  action?: unknown;
  age?: unknown;
  campusEmail?: unknown;
  confirmation?: unknown;
  email?: unknown;
  firstName?: unknown;
  lastName?: unknown;
  password?: unknown;
  confirmPassword?: unknown;
};

export async function GET(request: Request) {
  try {
    const auth = await requireSupabaseUser(request, {
      limit: 60,
      scope: "mobile-settings:user",
      windowMs: 60_000,
    });

    if (auth.response || !auth.user) {
      return auth.response;
    }

    const { supabase, user } = auth;
    const service = createServiceClient();
    const [profileResult, holdingsResult, tradesResult, campusStatus] =
      await Promise.all([
        supabase
          .from("users")
          .select('"First Name","Last Name",age,email,role,created_at')
          .eq("auth_user_id", user.id)
          .maybeSingle(),
        supabase
          .from("holdings")
          .select("id", { count: "exact", head: true })
          .eq("user_id", user.id),
        supabase
          .from("trades")
          .select("id", { count: "exact", head: true })
          .eq("user_id", user.id),
        getCampusStatus(service, user),
      ]);

    if (profileResult.error) throw new Error(profileResult.error.message);
    if (holdingsResult.error) throw new Error(holdingsResult.error.message);
    if (tradesResult.error) throw new Error(tradesResult.error.message);

    return apiOk({
      accountCreatedAt: user.created_at,
      campusStatus,
      holdingsCount: holdingsResult.count ?? 0,
      identitiesCount: user.identities?.length ?? 0,
      lastSignInAt: user.last_sign_in_at,
      profile: profileResult.data,
      tradesCount: tradesResult.count ?? 0,
      userEmail: user.email ?? "",
      isAnonymous: isAnonymousUser(user),
    });
  } catch (error) {
    return routeError(error, "Unable to load mobile settings.", 400);
  }
}

export async function POST(request: Request) {
  try {
    await guardMutation(request, {
      limit: 30,
      scope: "mobile-settings-mutate",
      windowMs: 60_000,
    });

    const auth = await requireSupabaseUser(request, {
      limit: 30,
      scope: "mobile-settings-mutate:user",
      windowMs: 60_000,
    });

    if (auth.response || !auth.user) {
      return auth.response;
    }

    const body = await readJsonBody<SettingsMutation>(request);
    const action = typeof body.action === "string" ? body.action : "";
    const { supabase, user } = auth;

    if (action === "profile") {
      const firstName = cleanName(body.firstName);
      const lastName = cleanName(body.lastName);
      const age = cleanAge(body.age);

      if (!firstName || !lastName || !age) {
        throw new Error("Enter your first name, last name, and an age between 13 and 120.");
      }

      const { error: profileError } = await supabase.from("users").upsert(
        {
          auth_user_id: user.id,
          "First Name": firstName,
          "Last Name": lastName,
          age,
          email: user.email ?? "",
          role: "user",
        },
        { onConflict: "auth_user_id" }
      );

      if (profileError) {
        throw new Error(profileError.message);
      }

      const { error: metadataError } = await supabase.auth.updateUser({
        data: {
          age,
          first_name: firstName,
          full_name: `${firstName} ${lastName}`,
          last_name: lastName,
          role: "user",
        },
      });

      if (metadataError) {
        throw new Error(metadataError.message);
      }

      return apiOk({ message: "Profile updated.", status: "success" });
    }

    if (action === "email") {
      if (isAnonymousUser(user)) {
        throw new Error(GUEST_ACCOUNT_REQUIRED_MESSAGE);
      }

      const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new Error("Enter a valid email address.");
      }

      const { error } = await supabase.auth.updateUser({ email });

      if (error) {
        throw new Error(error.message);
      }

      return apiOk({
        message: "Check your inbox to confirm the new email address.",
        status: "success",
      });
    }

    if (action === "password") {
      if (isAnonymousUser(user)) {
        throw new Error(GUEST_ACCOUNT_REQUIRED_MESSAGE);
      }

      const password = typeof body.password === "string" ? body.password : "";
      const confirmPassword =
        typeof body.confirmPassword === "string" ? body.confirmPassword : "";
      const validationMessage = getPasswordValidationMessage(password, confirmPassword);

      if (validationMessage) {
        throw new Error(`${validationMessage}.`);
      }

      const { error } = await supabase.auth.updateUser({ password });

      if (error) {
        throw new Error(error.message);
      }

      return apiOk({ message: "Password updated.", status: "success" });
    }

    if (action === "reset-password") {
      if (isAnonymousUser(user)) {
        throw new Error(GUEST_ACCOUNT_REQUIRED_MESSAGE);
      }

      if (!user.email) {
        throw new Error("No email is attached to this account.");
      }

      const origin = getRequestAppOrigin(request.headers);
      const { token } = await createPasswordResetRequest(
        createServiceClient(),
        user.email
      );
      const { error } = await supabase.auth.resetPasswordForEmail(user.email, {
        redirectTo: createAppUrl(
          `/auth/callback?next=/reset-password&reset_request=${encodeURIComponent(token)}`,
          origin
        ),
      });

      if (error) {
        throw new Error(error.message);
      }

      return apiOk({ message: "Password reset email sent.", status: "success" });
    }

    if (action === "campus") {
      if (isAnonymousUser(user)) {
        throw new Error(GUEST_ACCOUNT_REQUIRED_MESSAGE);
      }

      const campusEmail =
        typeof body.campusEmail === "string" ? body.campusEmail.trim().toLowerCase() : "";
      const apiKey = process.env.RESEND_API_KEY;
      const from = process.env.CAMPUS_VERIFY_FROM;

      if (!apiKey || !from) {
        throw new Error("Campus email delivery is not configured yet.");
      }

      const service = createServiceClient();
      const { token } = await createCampusVerificationRequest(service, user.id, campusEmail);
      const origin = getRequestAppOrigin(request.headers);
      const verifyUrl = createAppUrl(
        `/api/campus/verify?token=${encodeURIComponent(token)}`,
        origin
      );
      const response = await fetch("https://api.resend.com/emails", {
        body: JSON.stringify({
          from,
          html: `<p>Verify your StockZeo campus access:</p><p><a href="${verifyUrl}">Join your campus arena</a></p><p>This link expires in 30 minutes.</p>`,
          subject: "Verify your StockZeo campus",
          to: [campusEmail],
        }),
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        method: "POST",
      });

      if (!response.ok) {
        throw new Error("Unable to send campus verification email.");
      }

      return apiOk({
        message: "Check your school inbox for a campus verification link.",
        status: "success",
      });
    }

    if (action === "delete-account") {
      const confirmation =
        typeof body.confirmation === "string" ? body.confirmation.trim() : "";

      if (confirmation !== "DELETE") {
        throw new Error("Type DELETE to confirm account deletion.");
      }

      const service = createServiceClient();
      const { error } = await service.auth.admin.deleteUser(user.id);

      if (error) {
        throw new Error(error.message);
      }

      await supabase.auth.signOut({ scope: "global" });
      return apiOk({ message: "Account deleted.", status: "success" });
    }

    throw new Error("Choose a valid settings action.");
  } catch (error) {
    return routeError(error, "Unable to update mobile settings.", 400);
  }
}

function cleanName(value: unknown) {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, 80) : "";
}

function cleanAge(value: unknown) {
  const age = Number(value);

  return Number.isInteger(age) && age >= 13 && age <= 120 ? age : null;
}
