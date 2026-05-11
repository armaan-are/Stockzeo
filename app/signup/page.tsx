"use client";

import { signup } from "@/app/auth/actions";
import Link from "next/link";
import { useActionState } from "react";

const initialState = {
  message: "",
};

export default function SignupPage() {
  const [signupState, signupAction, signupPending] = useActionState(
    signup,
    initialState
  );

  return (
    <main className="flex min-h-screen items-center justify-center bg-black px-6 py-12 text-white">
      <section className="w-full max-w-md rounded-3xl border border-white/10 bg-zinc-950 p-6 shadow-2xl shadow-emerald-950/20">
        <div className="mb-8">
          <p className="text-sm font-medium text-emerald-400">Stockzeo</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">
            Create your account
          </h1>
        </div>

        <div className="mb-6 grid gap-3">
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

        <div className="mb-6 h-px bg-white/10" />

        <form action={signupAction} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-sm text-zinc-300" htmlFor="firstName">
                First name
              </label>
              <input
                className="mt-2 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none transition focus:border-emerald-400"
                id="firstName"
                name="firstName"
                required
                type="text"
              />
            </div>
            <div>
              <label className="text-sm text-zinc-300" htmlFor="lastName">
                Last name
              </label>
              <input
                className="mt-2 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none transition focus:border-emerald-400"
                id="lastName"
                name="lastName"
                required
                type="text"
              />
            </div>
          </div>

          <div>
            <label className="text-sm text-zinc-300" htmlFor="email">
              Email
            </label>
            <input
              className="mt-2 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none transition focus:border-emerald-400"
              id="email"
              name="email"
              required
              type="email"
            />
          </div>

          <div>
            <label className="text-sm text-zinc-300" htmlFor="password">
              Password
            </label>
            <input
              className="mt-2 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none transition focus:border-emerald-400"
              id="password"
              minLength={6}
              name="password"
              required
              type="password"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-[1fr_1.4fr]">
            <div>
              <label className="text-sm text-zinc-300" htmlFor="age">
                Age
              </label>
              <input
                className="mt-2 w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white outline-none transition focus:border-emerald-400"
                id="age"
                min={1}
                name="age"
                required
                type="number"
              />
            </div>
            <div>
              <label className="text-sm text-zinc-300" htmlFor="role">
                Role
              </label>
              <select
                className="mt-2 w-full rounded-2xl border border-white/10 bg-zinc-900 px-4 py-3 text-white outline-none transition focus:border-emerald-400"
                defaultValue="user"
                id="role"
                name="role"
              >
                <option value="user">User</option>
                <option value="admin">Admin</option>
              </select>
            </div>
          </div>

          {signupState.message ? (
            <p className="text-sm text-red-300">{signupState.message}</p>
          ) : null}

          <button
            className="w-full rounded-2xl bg-emerald-400 px-4 py-3 font-semibold text-black transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={signupPending}
            type="submit"
          >
            {signupPending ? "Creating account..." : "Create account"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-zinc-400">
          Already have an account?{" "}
          <Link className="font-medium text-emerald-400" href="/login">
            Sign in
          </Link>
        </p>
      </section>
    </main>
  );
}
