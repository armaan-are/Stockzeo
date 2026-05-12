"use client";

import { login, signInWithProvider, signup } from "@/app/auth/actions";
import challengesIcon from "@/images/icons/challenges_icon.png";
import portfolioIcon from "@/images/icons/portfolio_icon.png";
import tradeIcon from "@/images/icons/trade_icon.png";
import logo from "@/images/logo.png";
import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import { useActionState, useMemo, useState } from "react";

const initialState = {
  message: "",
};

const featureCards: Array<{
  title: string;
  body: string;
  icon: StaticImageData;
}> = [
  {
    title: "Portfolio rhythm",
    body: "Cash, holdings, history, and gains stay together without burying the signal.",
    icon: portfolioIcon,
  },
  {
    title: "Clean order flow",
    body: "Practice buying and selling with server-checked quotes before a trade is recorded.",
    icon: tradeIcon,
  },
  {
    title: "Daily reps",
    body: "Watchlists, challenges, and a simple dashboard keep the habit lightweight.",
    icon: challengesIcon,
  },
];

const screenshotSlots = [
  "Dashboard screenshot",
  "Stock detail screenshot",
  "Mobile trade ticket",
];

function cn(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(" ");
}

function ProviderButton({
  label,
  provider,
  mark,
}: {
  label: string;
  provider: "google" | "apple";
  mark: string;
}) {
  return (
    <form action={signInWithProvider}>
      <input name="provider" type="hidden" value={provider} />
      <button
        className="flex w-full items-center justify-center gap-3 rounded-md border border-white/12 bg-white px-4 py-3 text-sm font-extrabold text-[#142018] shadow-[0_1px_0_rgba(20,32,24,0.08)] transition hover:bg-[#f2f5ef]"
        type="submit"
      >
        <span className="grid h-6 w-6 place-items-center rounded-full border border-[#d8ded8] bg-[#f7f8f3] text-xs text-[#142018]">
          {mark}
        </span>
        {label}
      </button>
    </form>
  );
}

export default function PublicAuthLanding({
  authError,
  initialMode = "login",
}: {
  authError?: string;
  initialMode?: "login" | "signup";
}) {
  const [mode, setMode] = useState<"login" | "signup">(initialMode);
  const [loginState, loginAction, loginPending] = useActionState(
    login,
    initialState
  );
  const [signupState, signupAction, signupPending] = useActionState(
    signup,
    initialState
  );

  const isLogin = mode === "login";
  const isPending = isLogin ? loginPending : signupPending;
  const message = authError || (isLogin ? loginState.message : signupState.message);
  const action = isLogin ? loginAction : signupAction;
  const title = useMemo(
    () => (isLogin ? "Welcome back." : "Start paper trading."),
    [isLogin]
  );

  return (
    <main className="min-h-screen bg-[#f5f2ea] text-[#111913]">
      <section className="border-b border-[#d9ddcf] bg-[#101b2d] text-white">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-7 sm:px-8 lg:grid-cols-[1fr_460px] lg:px-10 lg:py-10">
          <div className="flex min-h-[780px] flex-col">
            <header className="flex items-center justify-between gap-5">
              <Link className="inline-flex items-center" href="/">
                <Image alt="StockZeo" className="h-auto w-40" priority src={logo} />
              </Link>
            </header>

            <div className="flex flex-1 flex-col justify-center gap-9 py-12 lg:py-8">
              <div>
                <h1 className="max-w-2xl text-4xl font-extrabold leading-[1.05] tracking-normal xl:text-5xl">
                  Practice trades before real money.
                </h1>
                <p className="mt-6 max-w-xl text-lg font-semibold leading-8 text-white/70">
                  StockZeo is a calm paper-trading workspace for learning order
                  flow, tracking positions, and building a real routine.
                </p>
                <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                  <button
                    className="rounded-md bg-[#20c997] px-5 py-3 text-sm font-extrabold text-[#07130f] shadow-[0_14px_30px_rgba(32,201,151,0.22)] transition hover:bg-[#35d7a8]"
                    onClick={() => setMode("signup")}
                    type="button"
                  >
                    Create account
                  </button>
                  <button
                    className="rounded-md border border-white/16 bg-white/8 px-5 py-3 text-sm font-extrabold text-white transition hover:bg-white/12"
                    onClick={() => setMode("login")}
                    type="button"
                  >
                    Sign in
                  </button>
                </div>
              </div>

              <div className="relative max-w-2xl">
                <div className="aspect-[16/10] rounded-md border border-dashed border-white/18 bg-white/[0.03] shadow-[0_24px_80px_rgba(0,0,0,0.22)]" />
              </div>
            </div>
          </div>

          <aside className="self-center rounded-md border border-white/10 bg-[#1C2333] p-5 text-white shadow-[0_24px_70px_rgba(0,0,0,0.24)] sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-extrabold text-white/52">StockZeo</p>
                <h2 className="mt-2 text-3xl font-extrabold tracking-normal">
                  {title}
                </h2>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-2 rounded-md bg-white/8 p-1">
              <button
                className={cn(
                  "rounded-md px-4 py-3 text-sm font-extrabold transition",
                  isLogin
                    ? "bg-white text-[#111913] shadow-sm"
                    : "text-white/58 hover:text-white"
                )}
                onClick={() => setMode("login")}
                type="button"
              >
                Sign in
              </button>
              <button
                className={cn(
                  "rounded-md px-4 py-3 text-sm font-extrabold transition",
                  !isLogin
                    ? "bg-white text-[#111913] shadow-sm"
                    : "text-white/58 hover:text-white"
                )}
                onClick={() => setMode("signup")}
                type="button"
              >
                Create account
              </button>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <ProviderButton label="Google" mark="G" provider="google" />
              <ProviderButton label="Apple" mark="A" provider="apple" />
            </div>

            <div className="my-5 flex items-center gap-3">
              <span className="h-px flex-1 bg-white/12" />
              <span className="text-xs font-extrabold uppercase tracking-[0.14em] text-white/42">
                or email
              </span>
              <span className="h-px flex-1 bg-white/12" />
            </div>

            <form action={action} className="space-y-4">
              {isLogin ? (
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
                    <label
                      className="text-sm font-bold text-white/66"
                      htmlFor="login-password"
                    >
                      Password
                    </label>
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
                  <input name="role" type="hidden" value="user" />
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
                        minLength={6}
                        name="password"
                        required
                        type="password"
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
                </>
              )}

              {message ? (
                <p className="rounded-md border border-[#e9c4c1] bg-[#fff2f0] px-4 py-3 text-sm font-bold text-[#9d433d]">
                  {message}
                </p>
              ) : null}

              <button
                className="w-full rounded-md bg-[#20c997] px-4 py-3.5 text-base font-extrabold text-[#07130f] shadow-[0_12px_24px_rgba(32,201,151,0.18)] transition hover:bg-[#35d7a8] disabled:cursor-not-allowed disabled:opacity-60"
                disabled={isPending}
                type="submit"
              >
                {isPending
                  ? isLogin
                    ? "Signing in..."
                    : "Creating account..."
                  : isLogin
                    ? "Sign in to StockZeo"
                    : "Create account"}
              </button>
            </form>

            <p className="mt-5 text-sm font-semibold leading-6 text-white/54">
              By continuing, you agree to the{" "}
              <Link className="font-extrabold text-white" href="/terms">
                Terms
              </Link>{" "}
              and{" "}
              <Link className="font-extrabold text-white" href="/privacy">
                Privacy Policy
              </Link>
              .
            </p>
          </aside>
        </div>
      </section>

      <section className="border-b border-[#d9ddcf] bg-[#f5f2ea] px-5 py-16 sm:px-8 lg:px-10">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-2xl">
            <p className="text-sm font-extrabold uppercase tracking-[0.16em] text-[#5d6d62]">
              Built for the first hundred reps
            </p>
            <h2 className="mt-3 text-4xl font-extrabold tracking-normal text-[#111913]">
              Enough structure to learn, not so much that it gets in the way.
            </h2>
          </div>
          <div className="mt-9 grid gap-4 md:grid-cols-3">
            {featureCards.map((card) => (
              <article
                className="rounded-md border border-[#d9ddcf] bg-[#fbfaf5] p-5 shadow-[0_1px_0_rgba(17,25,19,0.05)]"
                key={card.title}
              >
                <Image alt="" className="h-12 w-12" src={card.icon} />
                <h3 className="mt-5 text-xl font-extrabold">{card.title}</h3>
                <p className="mt-3 text-base font-semibold leading-7 text-[#59625a]">
                  {card.body}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-[#101b2d] px-5 py-16 text-white sm:px-8 lg:px-10">
        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[0.72fr_1.28fr]">
          <div>
            <p className="text-sm font-extrabold uppercase tracking-[0.16em] text-emerald-200">
              Product screenshots
            </p>
            <h2 className="mt-3 text-4xl font-extrabold tracking-normal">
              Drop your real device shots here when the screens are ready.
            </h2>
            <p className="mt-4 text-base font-semibold leading-7 text-white/66">
              The layout leaves clean, fixed places for dashboard, stock detail,
              and mobile screenshots without making the homepage feel like a
              generated mockup wall.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {screenshotSlots.map((slot, index) => (
              <div
                className={cn(
                  "rounded-md border border-dashed border-white/22 bg-white/[0.04] p-4",
                  index === 0 ? "md:col-span-2" : "",
                  index === 2 ? "md:row-span-2" : ""
                )}
                key={slot}
              >
                <div
                  className={cn(
                    "grid place-items-center rounded-md border border-white/10 bg-[#0b1424] text-center",
                    index === 2 ? "aspect-[9/16]" : "aspect-[16/10]"
                  )}
                >
                  <div>
                    <p className="text-sm font-extrabold text-white/76">{slot}</p>
                    <p className="mt-2 text-xs font-bold uppercase tracking-[0.14em] text-white/36">
                      replace with image
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
