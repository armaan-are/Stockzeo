"use client";

import {
  login,
  requestPasswordReset,
  signInWithProvider,
  signup,
} from "@/app/auth/actions";
import { ContentContainer } from "@/components/content-container";
import PasswordRequirements from "@/components/password-requirements";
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

const liveTrades = [
  { name: "Armaan", result: "+12.4%", trade: "Bought NVDA" },
  { name: "Sarah", result: "+8.1%", trade: "Bought AAPL" },
  { name: "Mike", result: "-4.3%", trade: "Bought TSLA" },
];

const whatIfReturns = [
  { result: "+$684", symbol: "NVDA" },
  { result: "+$132", symbol: "AAPL" },
  { result: "-$84", symbol: "TSLA" },
];

const storyScreenshots = [
  {
    alt: "Stockzeo AAPL stock detail page with price chart and order ticket",
    copy: "Search a ticker, read the chart, and submit a simulated stock order with virtual cash.",
    label: "Practice a paper trade",
    src: "/marketing/stockzeo-stock-aapl.jpg",
  },
  {
    alt: "Stockzeo trade page showing trending stocks and holdings",
    copy: "Follow trending stocks, current holdings, and market movement from one clean workspace.",
    label: "Build a simulated portfolio",
    src: "/marketing/stockzeo-trade.jpg",
  },
  {
    alt: "Stockzeo challenges page showing featured paper trading challenges",
    copy: "Use challenges, achievements, and rankings to make stock market practice feel like a game.",
    label: "Play the investing game",
    src: "/marketing/stockzeo-challenges.jpg",
  },
];

const searchIntentBlocks = [
  {
    body: "StockZeo is built for people searching for a free paper trading app, stock market simulator, or virtual investing game that explains the mechanics before real money is involved.",
    title: "Paper trading app for beginners",
  },
  {
    body: "Practice market orders, portfolio allocation, holdings review, and trade history with simulated cash while StockZeo keeps real brokerage execution out of the experience.",
    title: "Stock simulator with portfolio tracking",
  },
  {
    body: "Challenges and leaderboards add game-style motivation without turning simulated performance into financial advice, prize claims, or a promise of real-world returns.",
    title: "Investing game, not investment advice",
  },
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
  provider: OAuthProvider;
}) {
  return (
    <form action={signInWithProvider}>
      <input name="provider" type="hidden" value={provider} />
      {nextPath ? <input name="next" type="hidden" value={nextPath} /> : null}
      <button
        className="relative flex h-11 w-full items-center justify-center rounded border border-[#747775] bg-white px-3 text-sm font-medium leading-5 text-[#1F1F1F] transition hover:bg-[#F8FAFF] focus:outline-none focus:ring-4 focus:ring-white/20 active:bg-[#F1F3F4]"
        style={{ fontFamily: "Roboto, Arial, sans-serif" }}
        type="submit"
      >
        <span
          aria-hidden="true"
          className="absolute left-3 flex h-5 w-5 items-center justify-center rounded-full border border-[#DADCE0] text-xs font-bold"
        >
          {provider === "google" ? "G" : "A"}
        </span>
        Continue with {label}
      </button>
    </form>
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
          : "",
    [authDestination, isForgot, isLogin]
  );
  const authCard = (
    <aside
      className={cn(
        "w-full self-center rounded-md border border-white/10 bg-[#1C2333] p-5 text-white shadow-[0_24px_70px_rgba(0,0,0,0.24)] sm:p-6",
        surface === "login" && "max-w-[500px]",
        surface === "login" && !isLogin && !isForgot && "sm:min-h-[52rem]"
      )}
    >
      {title ? (
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-3xl font-extrabold tracking-normal">
              {title}
            </h2>
          </div>
        </div>
      ) : null}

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
          <div
            className={cn(
              "grid grid-cols-2 gap-1 rounded-md border border-white/10 bg-[#121A2A] p-1.5 shadow-inner shadow-black/25",
              title ? "mt-7" : "mt-0"
            )}
          >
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
            <span className="text-xs font-extrabold tracking-normal text-white/42">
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
      <main className="min-h-screen bg-[#0B1426] text-white">
        <ContentContainer
          className="flex min-h-screen flex-col gap-10 py-8 lg:py-12"
          width="marketing"
        >
          <header className="flex flex-wrap items-center justify-between gap-4">
            <Link className="inline-flex items-center" href="/">
              <Image alt="StockZeo" className="h-auto w-40" priority src={logo} />
            </Link>
            <nav className="flex flex-wrap items-center justify-end gap-5 text-sm font-extrabold">
              <Link className="text-[#20c997] transition hover:text-[#35d7a8]" href="/">
                Home
              </Link>
              <Link className="text-white/64 transition hover:text-white" href="/support">
                Support
              </Link>
              <Link
                className="text-white/64 transition hover:text-white"
                href="/support/trust/privacy-policy"
              >
                Privacy
              </Link>
            </nav>
          </header>
          <div className="grid flex-1 gap-10 lg:grid-cols-[minmax(0,0.85fr)_500px] lg:items-center">
            <section className="max-w-2xl">
              <h1 className="mt-4 text-5xl font-extrabold leading-[1.02] tracking-normal sm:text-6xl">
                Lets start investing.
              </h1>
              <p className="mt-6 max-w-xl text-lg font-semibold leading-8 text-white/62">
                Sign in or create an account to practice stock trades with
                virtual cash, portfolio tracking, and no real-money execution.
              </p>
            </section>
            <div className="w-full">{authCard}</div>
          </div>
        </ContentContainer>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#0B1426] text-white">
      <section className="relative isolate overflow-hidden border-b border-white/10 bg-[#0B1426]">
        <Image
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-20 h-full w-full object-cover opacity-34"
          fill
          priority
          sizes="100vw"
          src="/marketing/stockzeo-landing-background.png"
        />
        <div className="absolute inset-0 -z-10 bg-[#07111f]/88" />
        <div className="absolute inset-x-0 bottom-0 -z-10 h-40 bg-gradient-to-t from-[#0B1426] to-transparent" />
        <ContentContainer className="relative z-10 py-5" width="marketing">
          <header className="flex flex-wrap items-center justify-between gap-4">
            <Link className="inline-flex items-center" href="/">
              <Image alt="StockZeo" className="h-auto w-36" priority src={logo} />
            </Link>
            <nav className="flex flex-wrap items-center gap-5 text-sm font-extrabold text-white/68">
              <a className="transition hover:text-white" href="#how-it-works">
                How it works
              </a>
              <Link className="transition hover:text-white" href="/support">
                Support
              </Link>
              <Link
                className="rounded-md bg-[#20c997] px-4 py-2 text-[#07130f] transition hover:bg-[#35d7a8]"
                href="/signon?mode=signup"
              >
                Start Investing
              </Link>
            </nav>
          </header>
        </ContentContainer>

        <ContentContainer
          className="relative z-10 grid gap-10 py-12 lg:grid-cols-[minmax(0,0.95fr)_minmax(280px,0.45fr)] lg:items-center lg:py-20"
          width="marketing"
        >
          <div className="mt-12 max-w-3xl sm:mt-14">
            <h1 className="text-[clamp(2.5rem,5vw,4.75rem)] font-extrabold leading-[1.02] tracking-normal">
              Paper trade stocks without risking real money.
            </h1>
            <p className="mt-6 max-w-2xl text-xl font-semibold leading-9 text-white/70">
              StockZeo is a stock market simulator and investing game where you
              start with $1,000 of virtual cash, build a portfolio, and learn how
              market moves change your balance.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                className="inline-flex min-h-13 items-center justify-center rounded-md bg-[#20c997] px-7 py-4 text-base font-extrabold text-[#07130f] transition hover:bg-[#56e0b2]"
                href="/signon?mode=signup"
              >
                Start Investing
              </Link>
            </div>
          </div>
          <div className="flex justify-center lg:justify-end">
            <Image
              alt="StockZeo app preview"
              className="h-auto w-full max-w-[300px] drop-shadow-[0_28px_70px_rgba(0,0,0,0.38)] sm:max-w-[340px] lg:max-w-[360px]"
              priority
              src={homeDeviceMockup}
            />
          </div>
        </ContentContainer>
      </section>

      <ContentContainer width="marketing">
        <section className="py-14 sm:py-16" id="how-it-works">
          <PublicCompetitiveSection />
          <div className="mt-12 max-w-3xl sm:mt-14">
            <h2 className="text-4xl font-extrabold leading-[1.05] tracking-normal text-white sm:text-5xl">
              How the paper trading simulator works.
            </h2>
            <p className="mt-5 max-w-2xl text-lg font-semibold leading-8 text-white/62">
              Search real stock symbols, place market-only simulated orders, and
              see how each choice changes your paper portfolio over time.
            </p>
          </div>
          <div className="mt-8 grid gap-5 lg:grid-cols-3">
            {storyScreenshots.map((screenshot) => (
              <article
                className="overflow-hidden rounded-md border border-white/10 bg-[#101B2D]"
                key={screenshot.src}
              >
                <div className="border-b border-white/10 px-5 py-4">
                  <h3 className="text-2xl font-extrabold text-white">
                    {screenshot.label}
                  </h3>
                  <p className="mt-2 text-sm font-bold leading-6 text-white/56">
                    {screenshot.copy}
                  </p>
                </div>
                <Image
                  alt={screenshot.alt}
                  className="aspect-[4/3] w-full object-cover object-left-top"
                  height={screenshot.src.includes("stock-aapl") ? 777 : 731}
                  src={screenshot.src}
                  width={1487}
                />
              </article>
            ))}
          </div>
        </section>
      </ContentContainer>

      <ContentContainer width="marketing">
        <section className="border-t border-white/10 py-14">
          <div className="max-w-3xl">
            <h2 className="text-4xl font-extrabold leading-[1.05] tracking-normal text-white sm:text-5xl">
              Built for paper trading searches that actually matter.
            </h2>
            <p className="mt-5 text-lg font-semibold leading-8 text-white/62">
              People look for stock simulators for different reasons: school,
              investing practice, fantasy stock competitions, or a safer way to
              understand buying and selling shares. StockZeo keeps those paths
              in one focused web app.
            </p>
          </div>
          <div className="mt-8 grid gap-4 lg:grid-cols-3">
            {searchIntentBlocks.map((block) => (
              <article
                className="border-l-2 border-[#20c997] bg-[#101B2D]/60 py-2 pl-6"
                key={block.title}
              >
                <h3 className="text-2xl font-extrabold text-white">{block.title}</h3>
                <p className="mt-3 text-base font-semibold leading-7 text-white/62">
                  {block.body}
                </p>
              </article>
            ))}
          </div>
        </section>
      </ContentContainer>

      <ContentContainer width="marketing">
        <section className="grid gap-5 border-t border-white/10 py-14 lg:grid-cols-[0.9fr_1fr] lg:items-start">
          <div>
            <h2 className="max-w-2xl text-4xl font-extrabold leading-[1.05] tracking-normal text-white sm:text-5xl">
              A stock market game with real learning behind it.
            </h2>
            <p className="mt-5 max-w-xl text-lg font-semibold leading-8 text-white/62">
              Compete on simulated performance, compare decisions, and keep the
              lesson when a trade works or misses.
            </p>
          </div>
          <div className="grid gap-3">
            {liveTrades.map((trade) => (
              <article
                className="grid min-h-20 grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-md border border-white/10 bg-[#101B2D] px-5"
                key={trade.name}
              >
                <div>
                  <h3 className="truncate text-xl font-extrabold text-white">
                    {trade.name}
                  </h3>
                  <p className="mt-1 text-sm font-bold text-white/52">
                    {trade.trade}
                  </p>
                </div>
                <p
                  className={cn(
                    "text-xl font-extrabold",
                    trade.result.startsWith("-") ? "text-[#ff8f8f]" : "text-[#20c997]"
                  )}
                >
                  {trade.result}
                </p>
              </article>
            ))}
          </div>
        </section>
      </ContentContainer>

      <ContentContainer width="marketing">
        <section className="border-t border-white/10 py-14">
          <div className="grid gap-5 lg:grid-cols-[0.72fr_1fr] lg:items-center">
            <div>
              <h2 className="text-4xl font-extrabold leading-[1.05] tracking-normal text-white sm:text-5xl">
                What if you paper traded it earlier?
              </h2>
              <p className="mt-5 max-w-xl text-lg font-semibold leading-8 text-white/62">
                Replay missed wins, bad calls, and simulated trades you would
                brag about for a month without putting real cash at risk.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {whatIfReturns.map((item) => (
                <div
                  className="rounded-md border border-white/10 bg-[#101B2D] p-5"
                  key={item.symbol}
                >
                  <p className="text-sm font-extrabold text-white/50">
                    {item.symbol} one year ago
                  </p>
                  <p
                    className={cn(
                      "mt-4 text-4xl font-extrabold tracking-normal",
                      item.result.startsWith("-") ? "text-[#ff8f8f]" : "text-[#20c997]"
                    )}
                  >
                    {item.result}
                  </p>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <p className="text-xl font-extrabold text-white">
              Could you have done better?
            </p>
            <Link
              className="inline-flex min-h-11 items-center justify-center rounded-md border border-white/18 px-5 py-3 text-sm font-extrabold text-white transition hover:border-white/36 hover:bg-white/8"
              href="/signon?mode=signup"
            >
              Find out
            </Link>
          </div>
        </section>
      </ContentContainer>

    </main>
  );
}
