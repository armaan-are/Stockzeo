"use client";

import {
  login,
  requestPasswordReset,
  signInWithProvider,
  signup,
} from "@/app/auth/actions";
import { ContentContainer } from "@/components/content-container";
import PasswordRequirements from "@/components/password-requirements";
import PublicCommunityShowcase from "@/components/public-community-showcase";
import PublicCompetitiveSection from "@/components/public-competitive-section";
import homeDeviceMockup from "@/images/home-device-mockup.png";
import logo from "@/images/logo.png";
import Image from "next/image";
import Link from "next/link";
import { getPasswordValidationMessage } from "@/lib/security/password";
import { useActionState, useMemo, useState } from "react";

const initialState = {
  message: "",
};

type OAuthProvider = "google" | "apple";

const activeOAuthProviders: Array<{
  label: string;
  provider: OAuthProvider;
}> = [{ label: "Google", provider: "google" }];

function cn(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(" ");
}

function ProviderButton({
  label,
  nextPath,
  provider,
}: {
  label: string;
  nextPath?: string;
  provider: OAuthProvider;
}) {
  return (
    <form action={signInWithProvider}>
      <input name="provider" type="hidden" value={provider} />
      {nextPath ? <input name="next" type="hidden" value={nextPath} /> : null}
      <button
        className="group flex min-h-14 w-full items-center justify-center gap-3 rounded-md border border-white/14 bg-white px-4 py-3 text-sm font-extrabold text-[#142018] shadow-[0_14px_36px_rgba(0,0,0,0.22)] transition hover:-translate-y-0.5 hover:bg-[#f7faf7] hover:shadow-[0_18px_44px_rgba(0,0,0,0.3)] focus:outline-none focus:ring-4 focus:ring-[#20c997]/25"
        type="submit"
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F4F6F4] transition group-hover:bg-white">
          {provider === "google" ? <GoogleLogo /> : <AppleLogo />}
        </span>
        Continue with {label}
      </button>
    </form>
  );
}

function GoogleLogo() {
  return (
    <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24">
      <path
        d="M21.8 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.5a4.7 4.7 0 0 1-2 3.1V20h3.3c1.9-1.8 3-4.4 3-7.8Z"
        fill="#4285F4"
      />
      <path
        d="M12 22c2.7 0 5-0.9 6.7-2.5l-3.3-2.6c-.9.6-2.1 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3v2.7A10 10 0 0 0 12 22Z"
        fill="#34A853"
      />
      <path
        d="M6.4 13.8a6 6 0 0 1 0-3.6V7.5H3a10 10 0 0 0 0 9l3.4-2.7Z"
        fill="#FBBC05"
      />
      <path
        d="M12 6.1c1.5 0 2.8.5 3.8 1.5l2.9-2.9A9.7 9.7 0 0 0 12 2a10 10 0 0 0-9 5.5l3.4 2.7C7.2 7.9 9.4 6.1 12 6.1Z"
        fill="#EA4335"
      />
    </svg>
  );
}

function AppleLogo() {
  return (
    <svg
      aria-hidden="true"
      className="h-5 w-5 text-black"
      fill="currentColor"
      viewBox="0 0 24 24"
    >
      <path d="M16.4 2.2c0 1.1-.4 2.1-1.2 2.9-.8.9-1.8 1.4-2.8 1.3-.1-1.1.4-2.2 1.1-3 .8-.8 2-1.4 2.9-1.2Zm3.5 15.8c-.5 1.1-.8 1.6-1.5 2.5-1 1.3-2.3 2.9-4 2.9-1.5 0-1.9-.9-3.9-.9s-2.5.9-3.9.9c-1.7.1-3-1.4-4-2.8C.1 17.2-.2 11.4 1.4 8.7c1.1-1.9 2.9-3 4.6-3 1.8 0 2.9 1 3.9 1s2.5-1.2 4.2-1c.7 0 2.7.3 4 2.2-.1.1-2.4 1.4-2.4 4.2 0 3.3 2.9 4.4 3 4.4-.1.1-.5 1.4-.8 1.5Z" />
    </svg>
  );
}

export default function PublicAuthLanding({
  authDestination,
  authError,
  initialMode = "login",
  nextPath,
  surface = "landing",
  statusMessage,
}: {
  authDestination?: string;
  authError?: string;
  initialMode?: "login" | "signup";
  nextPath?: string;
  surface?: "landing" | "login";
  statusMessage?: string;
}) {
  const [mode, setMode] = useState<"login" | "signup" | "forgot">(initialMode);
  const [signupPassword, setSignupPassword] = useState("");
  const [loginState, loginAction, loginPending] = useActionState(
    login,
    initialState
  );
  const [signupState, signupAction, signupPending] = useActionState(
    signup,
    initialState
  );
  const [resetState, resetAction, resetPending] = useActionState(
    requestPasswordReset,
    initialState
  );

  const isLogin = mode === "login";
  const isForgot = mode === "forgot";
  const isPending = isForgot ? resetPending : isLogin ? loginPending : signupPending;
  const isSignupPasswordReady = !getPasswordValidationMessage(signupPassword);
  const message =
    authError ||
    (isForgot ? resetState.message : isLogin ? loginState.message : signupState.message);
  const action = isForgot ? resetAction : isLogin ? loginAction : signupAction;
  const title = useMemo(
    () =>
      authDestination
        ? `${isLogin ? "Sign in" : isForgot ? "Reset password for" : "Sign up for"} ${authDestination}.`
        : isForgot
          ? "Reset your password."
          : isLogin
            ? "Welcome back."
            : "Start paper trading.",
    [authDestination, isForgot, isLogin]
  );
  const authCard = (
    <aside
      className={cn(
        "w-full self-center rounded-md border border-white/10 bg-[#1C2333] p-5 text-white shadow-[0_24px_70px_rgba(0,0,0,0.24)] sm:p-6",
        surface === "login" && "max-w-[500px] sm:min-h-[52rem]"
      )}
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-3xl font-extrabold tracking-normal">
            {title}
          </h2>
        </div>
      </div>

      {isForgot ? (
        <button
          className="mt-6 text-sm font-extrabold text-[#20c997] transition hover:text-[#35d7a8]"
          onClick={() => setMode("login")}
          type="button"
        >
          Back to sign in
        </button>
      ) : (
        <>
          <div className="mt-7 grid grid-cols-2 gap-1 rounded-md border border-white/10 bg-[#121A2A] p-1.5 shadow-inner shadow-black/25">
            <button
              className={cn(
                "min-h-12 rounded-md px-4 py-3 text-sm font-extrabold transition focus:outline-none focus:ring-4 focus:ring-[#20c997]/20",
                isLogin
                  ? "bg-white text-[#111827] shadow-[0_10px_24px_rgba(0,0,0,0.22)]"
                  : "text-white/58 hover:bg-white/6 hover:text-white"
              )}
              onClick={() => setMode("login")}
              type="button"
            >
              Sign in
            </button>
            <button
              className={cn(
                "min-h-12 rounded-md px-4 py-3 text-sm font-extrabold transition focus:outline-none focus:ring-4 focus:ring-[#20c997]/20",
                !isLogin
                  ? "bg-white text-[#111827] shadow-[0_10px_24px_rgba(0,0,0,0.22)]"
                  : "text-white/58 hover:bg-white/6 hover:text-white"
              )}
              onClick={() => setMode("signup")}
              type="button"
            >
              Create account
            </button>
          </div>

          <div className="mt-5 grid gap-3">
            {activeOAuthProviders.map((oauthProvider) => (
              <ProviderButton
                key={oauthProvider.provider}
                label={oauthProvider.label}
                nextPath={nextPath}
                provider={oauthProvider.provider}
              />
            ))}
          </div>

          <div className="my-5 flex items-center gap-3">
            <span className="h-px flex-1 bg-white/12" />
            <span className="text-xs font-extrabold uppercase tracking-[0.14em] text-white/42">
              or email
            </span>
            <span className="h-px flex-1 bg-white/12" />
          </div>
        </>
      )}

      <form action={action} className="space-y-4">
        {nextPath ? <input name="next" type="hidden" value={nextPath} /> : null}
        {isForgot ? (
          <div>
            <label className="text-sm font-bold text-white/66" htmlFor="reset-email">
              Email
            </label>
            <input
              className="mt-2 w-full rounded-md border border-white/12 bg-[#111827] px-4 py-3 text-base font-bold text-white outline-none transition focus:border-[#20c997] focus:ring-4 focus:ring-[#20c997]/15"
              id="reset-email"
              name="email"
              required
              type="email"
            />
            <p className="mt-3 text-sm font-semibold leading-6 text-white/54">
              We will email a secure link if an account exists for this address.
            </p>
          </div>
        ) : isLogin ? (
          <>
            <div>
              <label className="text-sm font-bold text-white/66" htmlFor="login-email">
                Email
              </label>
              <input
                className="mt-2 w-full rounded-md border border-white/12 bg-[#111827] px-4 py-3 text-base font-bold text-white outline-none transition focus:border-[#20c997] focus:ring-4 focus:ring-[#20c997]/15"
                id="login-email"
                name="email"
                required
                type="email"
              />
            </div>
            <div>
              <div className="flex items-center justify-between gap-3">
                <label
                  className="text-sm font-bold text-white/66"
                  htmlFor="login-password"
                >
                  Password
                </label>
                <button
                  className="text-sm font-extrabold text-[#20c997] transition hover:text-[#35d7a8]"
                  onClick={() => setMode("forgot")}
                  type="button"
                >
                  Forgot password?
                </button>
              </div>
              <input
                className="mt-2 w-full rounded-md border border-white/12 bg-[#111827] px-4 py-3 text-base font-bold text-white outline-none transition focus:border-[#20c997] focus:ring-4 focus:ring-[#20c997]/15"
                id="login-password"
                name="password"
                required
                type="password"
              />
            </div>
          </>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-sm font-bold text-white/66" htmlFor="firstName">
                  First name
                </label>
                <input
                  className="mt-2 w-full rounded-md border border-white/12 bg-[#111827] px-4 py-3 text-base font-bold text-white outline-none transition focus:border-[#20c997] focus:ring-4 focus:ring-[#20c997]/15"
                  id="firstName"
                  name="firstName"
                  required
                  type="text"
                />
              </div>
              <div>
                <label className="text-sm font-bold text-white/66" htmlFor="lastName">
                  Last name
                </label>
                <input
                  className="mt-2 w-full rounded-md border border-white/12 bg-[#111827] px-4 py-3 text-base font-bold text-white outline-none transition focus:border-[#20c997] focus:ring-4 focus:ring-[#20c997]/15"
                  id="lastName"
                  name="lastName"
                  required
                  type="text"
                />
              </div>
            </div>
            <div>
              <label className="text-sm font-bold text-white/66" htmlFor="signup-email">
                Email
              </label>
              <input
                className="mt-2 w-full rounded-md border border-white/12 bg-[#111827] px-4 py-3 text-base font-bold text-white outline-none transition focus:border-[#20c997] focus:ring-4 focus:ring-[#20c997]/15"
                id="signup-email"
                name="email"
                required
                type="email"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-[1.2fr_0.8fr]">
              <div>
                <label className="text-sm font-bold text-white/66" htmlFor="signup-password">
                  Password
                </label>
                <input
                  className="mt-2 w-full rounded-md border border-white/12 bg-[#111827] px-4 py-3 text-base font-bold text-white outline-none transition focus:border-[#20c997] focus:ring-4 focus:ring-[#20c997]/15"
                  id="signup-password"
                  minLength={10}
                  name="password"
                  onChange={(event) => setSignupPassword(event.target.value)}
                  required
                  type="password"
                  value={signupPassword}
                />
              </div>
              <div>
                <label className="text-sm font-bold text-white/66" htmlFor="signup-age">
                  Age
                </label>
                <input
                  className="mt-2 w-full rounded-md border border-white/12 bg-[#111827] px-4 py-3 text-base font-bold text-white outline-none transition focus:border-[#20c997] focus:ring-4 focus:ring-[#20c997]/15"
                  id="signup-age"
                  min={1}
                  name="age"
                  required
                  type="number"
                />
              </div>
            </div>
            <PasswordRequirements password={signupPassword} />
          </>
        )}

        {message ? (
          <p
            className={cn(
              "rounded-md px-4 py-3 text-sm font-bold",
              isForgot && resetState.message && !authError
                ? "border border-emerald-300/30 bg-emerald-300/12 text-emerald-100"
                : "border border-[#e9c4c1] bg-[#fff2f0] text-[#9d433d]"
            )}
          >
            {message}
          </p>
        ) : null}

        {statusMessage ? (
          <p className="rounded-md border border-emerald-300/30 bg-emerald-300/12 px-4 py-3 text-sm font-bold text-emerald-100">
            {statusMessage}
          </p>
        ) : null}

        <button
          className="w-full rounded-md bg-[#20c997] px-4 py-3.5 text-base font-extrabold text-[#07130f] transition hover:bg-[#35d7a8] disabled:cursor-not-allowed disabled:opacity-60"
          disabled={
            isPending || (!isLogin && !isForgot && !isSignupPasswordReady)
          }
          type="submit"
        >
          {isPending
            ? isForgot
              ? "Sending reset link..."
              : isLogin
                ? "Signing in..."
                : "Creating account..."
            : isForgot
              ? "Send reset link"
              : isLogin
                ? "Sign in to StockZeo"
                : "Create account"}
        </button>
      </form>

      <p className="mt-5 text-sm font-semibold leading-6 text-white/54">
        By continuing, you agree to the{" "}
        <Link className="font-extrabold text-white" href="/support/trust/terms-of-use">
          Terms
        </Link>{" "}
        and{" "}
        <Link className="font-extrabold text-white" href="/support/trust/privacy-policy">
          Privacy Policy
        </Link>
        .
      </p>
    </aside>
  );

  if (surface === "login") {
    return (
      <main className="min-h-[calc(100vh-4.75rem)] bg-[#101b2d] py-10 text-[#111913]">
        <ContentContainer
          className="grid min-h-[calc(100vh-10rem)] place-items-center"
          width="form"
        >
          {authCard}
        </ContentContainer>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f5f2ea] text-[#111913]">
      <section className="border-b border-[#d9ddcf] bg-[#101b2d] text-white">
        <ContentContainer className="grid gap-10 py-7 lg:grid-cols-[1fr_460px] lg:py-10" width="marketing">
          <div className="flex min-h-[780px] flex-col">
            <header className="flex items-center justify-between gap-5">
              <Link className="inline-flex items-center" href="/">
                <Image alt="StockZeo" className="h-auto w-40" priority src={logo} />
              </Link>
            </header>

            <div className="flex flex-1 flex-col justify-center gap-9 py-12 lg:py-8">
              <div>
                <h1 className="max-w-2xl text-4xl font-extrabold leading-[1.05] tracking-normal xl:text-5xl">
                  Master the market before risking real money.
                </h1>
                <p className="mt-6 max-w-xl text-lg font-semibold leading-8 text-white/70">
                  Stockzeo gives you a real trading experience with virtual capital, live pricing, 
                  and powerful portfolio analytics, all in a clean, distraction-free platform.
                </p>
                <p className="mt-6 max-w-xl text-lg font-semibold leading-8 text-white/70">
                  No real money. No brokerage account. Beginner friendly.</p>
                <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                </div>
              </div>

              <div className="max-w-[300px] ">
                <div className="overflow-hidden">
                  <Image
                    alt="StockZeo app preview"
                    className="h-auto w-full"
                    priority
                    src={homeDeviceMockup}
                  />
                </div>
              </div>
            </div>
          </div>

          {authCard}
        </ContentContainer>
      </section>

      <ContentContainer width="marketing">
        <PublicCompetitiveSection />
      </ContentContainer>

      <ContentContainer width="marketing">
        <PublicCommunityShowcase />
      </ContentContainer>

    </main>
  );
}
