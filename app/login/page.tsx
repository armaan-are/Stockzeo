"use client";

import { login } from "@/app/auth/actions";
import Link from "next/link";
import { useActionState } from "react";

const initialState = {
  message: "",
};

export default function LoginPage() {
  const [loginState, loginAction, loginPending] = useActionState(
    login,
    initialState
  );

  return (
    <main className="flex min-h-screen items-center justify-center bg-black px-6 py-12 text-white">
      <section className="w-full max-w-md rounded-3xl border border-white/10 bg-zinc-950 p-6 shadow-2xl shadow-emerald-950/20">
        <div className="mb-8">
          <p className="text-sm font-medium text-emerald-400">Stockzeo</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">
            Sign in or create an account
          </h1>
        </div>

        <form action={loginAction} className="space-y-4">
          <div>
            <label className="text-sm text-zinc-300" htmlFor="login-email">
              Email
            </label>
            <input
              className="mt-2 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none transition focus:border-emerald-400"
              id="login-email"
              name="email"
              required
              type="email"
            />
          </div>
          <div>
            <label className="text-sm text-zinc-300" htmlFor="login-password">
              Password
            </label>
            <input
              className="mt-2 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none transition focus:border-emerald-400"
              id="login-password"
              name="password"
              required
              type="password"
            />
          </div>
          {loginState.message ? (
            <p className="text-sm text-red-300">{loginState.message}</p>
          ) : null}
          <button
            className="w-full rounded-2xl bg-emerald-400 px-4 py-3 font-semibold text-black transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={loginPending}
            type="submit"
          >
            {loginPending ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <div className="my-6 h-px bg-white/10" />

        <div className="grid gap-3">
          <button
            className="w-full rounded-2xl border border-white/15 px-4 py-3 font-semibold text-zinc-400"
            disabled
            type="button"
          >
            Continue with Google
          </button>
          <button
            className="w-full rounded-2xl border border-white/15 px-4 py-3 font-semibold text-zinc-400"
            disabled
            type="button"
          >
            Continue with Apple
          </button>
        </div>

        <p className="mt-6 text-center text-sm text-zinc-400">
          New to Stockzeo?{" "}
          <Link className="font-medium text-emerald-400" href="/signup">
            Create an account
          </Link>
        </p>
      </section>
    </main>
  );
}
