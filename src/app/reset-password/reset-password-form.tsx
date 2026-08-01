"use client";

import {
  completePasswordReset,
  type ResetPasswordState,
} from "@/app/reset-password/actions";
import PasswordRequirements from "@/components/password-requirements";
import { getPasswordValidationMessage } from "@/lib/security/password";
import { useActionState, useState } from "react";

const initialState: ResetPasswordState = {};

export default function ResetPasswordForm() {
  const [state, action, pending] = useActionState(
    completePasswordReset,
    initialState
  );
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const isPasswordReady = !getPasswordValidationMessage(
    password,
    confirmPassword
  );

  return (
    <form action={action} className="mt-7 space-y-4">
      <div>
        <label className="text-sm font-bold text-white/66" htmlFor="password">
          New password
        </label>
        <input
          autoComplete="new-password"
          className="mt-2 w-full rounded-md border border-white/12 bg-[#111827] px-4 py-3 text-base font-bold text-white outline-none transition focus:border-[#22c55e] focus:ring-4 focus:ring-[#22c55e]/15"
          id="password"
          minLength={10}
          name="password"
          onChange={(event) => setPassword(event.target.value)}
          required
          type="password"
          value={password}
        />
      </div>

      <div>
        <label
          className="text-sm font-bold text-white/66"
          htmlFor="confirmPassword"
        >
          Confirm password
        </label>
        <input
          autoComplete="new-password"
          className="mt-2 w-full rounded-md border border-white/12 bg-[#111827] px-4 py-3 text-base font-bold text-white outline-none transition focus:border-[#22c55e] focus:ring-4 focus:ring-[#22c55e]/15"
          id="confirmPassword"
          minLength={10}
          name="confirmPassword"
          onChange={(event) => setConfirmPassword(event.target.value)}
          required
          type="password"
          value={confirmPassword}
        />
      </div>

      <PasswordRequirements
        confirmPassword={confirmPassword}
        password={password}
      />

      {state.message ? (
        <p className="rounded-md border border-[#e9c4c1] bg-[#fff2f0] px-4 py-3 text-sm font-bold text-[#9d433d]">
          {state.message}
        </p>
      ) : null}

      <button
        className="w-full rounded-md bg-[#22c55e] px-4 py-3.5 text-base font-extrabold text-[#07130f] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
        disabled={pending || !isPasswordReady}
        type="submit"
      >
        {pending ? "Securing account..." : "Set new password"}
      </button>
    </form>
  );
}
