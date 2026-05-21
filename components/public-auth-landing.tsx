"use client";

import { login, signInWithProvider, signup } from "@/app/auth/actions";
import PasswordRequirements from "@/components/password-requirements";
import homeDeviceMockup from "@/images/home-device-mockup.png";
import logo from "@/images/logo.png";
import Image from "next/image";
import Link from "next/link";
import { getPasswordValidationMessage } from "@/lib/security/password";
import { useActionState, useMemo, useState } from "react";

const initialState = {
  message: "",
};

const campusLeaders = [
  { name: "Maya Chen", school: "UConn", gain: "+18.4%", move: "Up 4", avatar: "MC" },
  { name: "Andre Lewis", school: "UConn", gain: "+15.9%", move: "Up 2", avatar: "AL" },
  { name: "Sofia Patel", school: "UConn", gain: "+12.7%", move: "New top 5", avatar: "SP" },
];

const liveCompetitionStats = [
  { label: "Active traders", value: "1,248" },
  { label: "Weekly trades", value: "8,920" },
  { label: "Club leagues", value: "34" },
  { label: "Longest streak", value: "19 days" },
];

const universities = ["UConn", "Boston College", "Rutgers", "Penn State"];

const howItWorksSteps = [
  {
    step: "1",
    title: "Create portfolio",
    body: "Start with virtual cash and a clean dashboard for your first watchlist.",
  },
  {
    step: "2",
    title: "Trade with live market data",
    body: "Search tickers, preview orders, and practice market buys or sells.",
  },
  {
    step: "3",
    title: "Compete and climb rankings",
    body: "Join campus challenges, track rank movement, and keep a streak alive.",
  },
];

const trustPoints = [
  "Virtual currency only",
  "No brokerage account required",
  "Beginner friendly",
  "Safe practice environment",
  "Built for education",
];

const communityFeed = [
  "Armaan beat 92% of traders this month.",
  "Computer Science Club challenge has 86 members.",
  "Finance League Season 2 starts Monday.",
  "Maya moved into first place after a clean earnings trade.",
];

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
  provider: "google" | "apple";
}) {
  return (
    <form action={signInWithProvider}>
      <input name="provider" type="hidden" value={provider} />
      {nextPath ? <input name="next" type="hidden" value={nextPath} /> : null}
      <button
        className="flex w-full items-center justify-center gap-3 rounded-md border border-white/12 bg-white px-4 py-3 text-sm font-extrabold text-[#142018] shadow-[0_1px_0_rgba(20,32,24,0.08)] transition hover:bg-[#f2f5ef]"
        type="submit"
      >
        {provider === "google" ? <GoogleLogo /> : <AppleLogo />}
        {label}
      </button>
    </form>
  );
}

function GoogleLogo() {
  return (
    <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24">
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
  authError,
  initialMode = "login",
  nextPath,
  surface = "landing",
  statusMessage,
}: {
  authError?: string;
  initialMode?: "login" | "signup";
  nextPath?: string;
  surface?: "landing" | "login";
  statusMessage?: string;
}) {
  const [mode, setMode] = useState<"login" | "signup">(initialMode);
  const [signupPassword, setSignupPassword] = useState("");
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
  const isSignupPasswordReady = !getPasswordValidationMessage(signupPassword);
  const message = authError || (isLogin ? loginState.message : signupState.message);
  const action = isLogin ? loginAction : signupAction;
  const title = useMemo(
    () => (isLogin ? "Welcome back." : "Start paper trading."),
    [isLogin]
  );
  const authCard = (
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
              ? "bg-[#ffffff77] text-[#000000]"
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
              ? "bg-[#ffffff77] text-[#000000]"
              : "text-black/58 hover:text-white"
          )}
          onClick={() => setMode("signup")}
          type="button"
        >
          Create account
        </button>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3">
        <ProviderButton label="Google" nextPath={nextPath} provider="google" />
        <ProviderButton label="Apple" nextPath={nextPath} provider="apple" />
      </div>

      <div className="my-5 flex items-center gap-3">
        <span className="h-px flex-1 bg-white/12" />
        <span className="text-xs font-extrabold uppercase tracking-[0.14em] text-white/42">
          or email
        </span>
        <span className="h-px flex-1 bg-white/12" />
      </div>

      <form action={action} className="space-y-4">
        {nextPath ? <input name="next" type="hidden" value={nextPath} /> : null}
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
          <p className="rounded-md border border-[#e9c4c1] bg-[#fff2f0] px-4 py-3 text-sm font-bold text-[#9d433d]">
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
          disabled={isPending || (!isLogin && !isSignupPasswordReady)}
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
  );

  if (surface === "login") {
    return (
      <main className="min-h-[calc(100vh-4.75rem)] bg-[#101b2d] px-5 py-10 text-[#111913] sm:px-8 lg:px-10">
        <div className="mx-auto grid min-h-[calc(100vh-10rem)] max-w-xl place-items-center">
          {authCard}
        </div>
      </main>
    );
  }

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
                  Master the market before risking real money.
                </h1>
                <p className="mt-6 max-w-xl text-lg font-semibold leading-8 text-white/70">
                  Stockzeo gives you a real trading experience with virtual capital, live pricing, 
                  and powerful portfolio analytics, all in a clean, distraction-free platform.
                </p>
                <p className="mt-6 max-w-xl text-lg font-semibold leading-8 text-white/70">
                  Try it out and compete with friends to make the most money.</p>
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
        </div>
      </section>

      <section className="border-b border-[#d9ddcf] bg-[#fbfaf5] px-5 py-16 sm:px-8 lg:px-10">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-2xl">
            <h2 className="text-4xl font-extrabold tracking-normal text-[#111913]">
              Three steps, then you are in the market.
            </h2>
          </div>
          <div className="mt-10 grid gap-5 lg:grid-cols-3">
            {howItWorksSteps.map((item, index) => (
              <article
                className="rounded-md bg-[#f5f2ea] p-5 shadow-[0_18px_45px_rgba(17,25,19,0.07)]"
                key={item.title}
              >
                <div className="flex items-center justify-between gap-4">
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-[#101b2d] text-sm font-extrabold text-white">
                    {item.step}
                  </span>
                  {index === 0 ? (
                    <span className="animate-[stockBuy_3s_ease-in-out_infinite] rounded-md bg-emerald-300 px-3 py-2 text-xs font-extrabold text-[#07130f]">
                      Buy AAPL
                    </span>
                  ) : null}
                  {index === 1 ? (
                    <span className="flex h-12 w-24 items-end gap-1">
                      {[24, 31, 28, 39, 52].map((height, barIndex) => (
                        <span
                          className="block w-full rounded-t bg-[#20c997]"
                          key={`${height}-${barIndex}`}
                          style={{ height }}
                        />
                      ))}
                    </span>
                  ) : null}
                  {index === 2 ? (
                    <span className="animate-[rankLift_3.4s_ease-in-out_infinite] rounded-md bg-white px-3 py-2 text-xs font-extrabold text-[#101b2d] shadow-sm">
                      #18 to #11
                    </span>
                  ) : null}
                </div>
                <h3 className="mt-8 text-2xl font-extrabold text-[#111913]">
                  {item.title}
                </h3>
                <p className="mt-3 text-base font-semibold leading-7 text-[#59625a]">
                  {item.body}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="border-b border-[#d9ddcf] bg-[#f5f2ea] px-5 py-16 sm:px-8 lg:px-10">
        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[0.86fr_1.14fr] lg:items-center">
          <div>
            <h2 className="max-w-xl text-4xl font-extrabold leading-tight tracking-normal text-[#111913]">
              Trade against your campus.
            </h2>
            <p className="mt-5 max-w-xl text-lg font-semibold leading-8 text-[#59625a]">
              Join public and private investing competitions with friends,
              clubs, classes, and universities.
            </p>
            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              {liveCompetitionStats.map((stat) => (
                <div
                  className="rounded-md bg-white px-4 py-4 shadow-[0_18px_44px_rgba(17,25,19,0.08)]"
                  key={stat.label}
                >
                  <p className="text-2xl font-extrabold text-[#111913]">
                    {stat.value}
                  </p>
                  <p className="mt-1 text-sm font-bold text-[#59625a]">
                    {stat.label}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-md bg-[#101b2d] p-4 text-white shadow-[0_28px_80px_rgba(16,27,45,0.22)] sm:p-5">
            <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
              <div className="rounded-md bg-white/[0.06] p-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-bold text-emerald-200">
                      Spring Trading Challenge
                    </p>
                    <h3 className="mt-1 text-2xl font-extrabold">
                      UConn leaderboard
                    </h3>
                  </div>
                  <div className="rounded-md bg-emerald-300 px-3 py-2 text-sm font-extrabold text-[#07130f]">
                    Live
                  </div>
                </div>

                <div className="mt-5 space-y-3">
                  {campusLeaders.map((leader, index) => (
                    <div
                      className={cn(
                        "flex items-center gap-3 rounded-md bg-white/[0.07] p-3",
                        index === 1 && "animate-[rankLift_3.6s_ease-in-out_infinite]"
                      )}
                      key={leader.name}
                    >
                      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#f5f2ea] text-sm font-extrabold text-[#101b2d]">
                        {leader.avatar}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-extrabold">
                          {leader.name}
                        </p>
                        <p className="text-xs font-bold text-white/52">
                          {leader.school} · {leader.move}
                        </p>
                      </div>
                      <p className="text-base font-extrabold text-emerald-200">
                        {leader.gain}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid gap-4">
                <div className="rounded-md bg-white/[0.06] p-4">
                  <h3 className="text-lg font-extrabold">Trending universities</h3>
                  <div className="mt-4 space-y-3">
                    {universities.map((school, index) => (
                      <div className="flex items-center justify-between" key={school}>
                        <span className="text-sm font-bold text-white/72">
                          {school}
                        </span>
                        <span className="h-2 w-24 overflow-hidden rounded-full bg-white/10">
                          <span
                            className="block h-full rounded-full bg-emerald-300"
                            style={{ width: `${88 - index * 13}%` }}
                          />
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="rounded-md bg-white/[0.06] p-4">
                  <h3 className="text-lg font-extrabold">Rank movement</h3>
                  <div className="mt-4 flex items-end gap-2">
                    {[36, 48, 42, 60, 72, 64, 86].map((height, index) => (
                      <span
                        className="block w-full rounded-t bg-emerald-300/80"
                        key={`${height}-${index}`}
                        style={{ height }}
                      />
                    ))}
                  </div>
                  <p className="mt-4 text-sm font-bold text-white/58">
                    Streaks, weekly gains, and challenge rank update as trades land.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-b border-[#d9ddcf] bg-[#fbfaf5] px-5 py-16 sm:px-8 lg:px-10">
        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:items-center">
          <div>
            <h2 className="text-4xl font-extrabold tracking-normal text-[#111913]">
              Learn without financial risk.
            </h2>
            <p className="mt-5 max-w-2xl text-lg font-semibold leading-8 text-[#59625a]">
              Stockzeo uses virtual currency only. There is no brokerage
              account, no real cash movement, and no pressure to learn by making
              expensive mistakes.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {trustPoints.map((point) => (
              <div
                className="rounded-md bg-[#101b2d] px-5 py-4 text-base font-extrabold text-white shadow-[0_16px_38px_rgba(16,27,45,0.16)]"
                key={point}
              >
                {point}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-[#f5f2ea] px-5 py-16 sm:px-8 lg:px-10">
        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
          <div>
            <h2 className="text-4xl font-extrabold tracking-normal text-[#111913]">
              Investing is better with competition.
            </h2>
            <p className="mt-5 text-base font-semibold leading-7 text-[#59625a]">
              Activity feeds, club challenges, reactions, profiles, and rank
              movement make paper trading feel alive instead of lonely.
            </p>
          </div>
          <div className="rounded-md bg-white p-5 shadow-[0_24px_70px_rgba(17,25,19,0.1)]">
            <div className="flex items-center justify-between gap-4">
              <h3 className="text-2xl font-extrabold text-[#111913]">
                Campus activity
              </h3>
              <span className="rounded-md bg-[#e3faf2] px-3 py-2 text-sm font-extrabold text-[#126b53]">
                216 reactions
              </span>
            </div>
            <div className="mt-5 space-y-3">
              {communityFeed.map((item, index) => (
                <div
                  className="rounded-md bg-[#f5f2ea] px-4 py-3"
                  key={item}
                >
                  <div className="flex gap-3">
                    <div className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#101b2d] text-xs font-extrabold text-white">
                      {index + 1}
                    </div>
                    <div>
                      <p className="text-sm font-extrabold text-[#111913]">
                        {item}
                      </p>
                      <p className="mt-1 text-xs font-bold text-[#59625a]">
                        Comments, reactions, and rank changes update the story.
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

    </main>
  );
}
