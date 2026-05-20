"use client";

import { passwordRequirements } from "@/lib/security/password";

export default function PasswordRequirements({
  className = "",
  confirmPassword,
  password,
}: {
  className?: string;
  confirmPassword?: string;
  password: string;
}) {
  const showMatch = confirmPassword !== undefined;

  return (
    <div className={className}>
      <p className="text-sm font-bold text-white/54">
        Password requirements
      </p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {passwordRequirements.map((requirement) => {
          const isMet = requirement.test(password);

          return (
            <p
              className={`text-xs font-bold ${
                isMet ? "text-emerald-200" : "text-white/46"
              }`}
              key={requirement.label}
            >
              <RequirementMark isMet={isMet} /> {requirement.label}
            </p>
          );
        })}
        {showMatch ? (
          <p
            className={`text-xs font-bold ${
              password && password === confirmPassword
                ? "text-emerald-200"
                : "text-white/46"
            }`}
          >
            <RequirementMark isMet={Boolean(password && password === confirmPassword)} />{" "}
            Passwords match
          </p>
        ) : null}
      </div>
    </div>
  );
}

function RequirementMark({ isMet }: { isMet: boolean }) {
  if (!isMet) {
    return (
      <span
        aria-hidden="true"
        className="mr-1 inline-block h-2 w-2 rounded-full bg-current opacity-50"
      />
    );
  }

  return (
    <svg
      aria-hidden="true"
      className="mr-1 inline-block h-3 w-3"
      fill="none"
      viewBox="0 0 16 16"
    >
      <path
        d="M13.3 4.2 6.6 11 2.8 7.2"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2.2"
      />
    </svg>
  );
}
