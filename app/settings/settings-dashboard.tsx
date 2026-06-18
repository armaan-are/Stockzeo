"use client";

import {
  deleteAccount,
  sendPasswordReset,
  requestCampusVerification,
  type SettingsActionState,
  updateEmail,
  updatePassword,
  updateProfile,
} from "@/app/settings/actions";
import type { CampusStatus } from "@/lib/campus/account";
import OnboardingModal from "@/components/onboarding-modal";
import PasswordRequirements from "@/components/password-requirements";
import {
  formatLinkedAuthProviders,
  type LinkedAuthProviders,
} from "@/lib/auth/linked-providers";
import { getPasswordValidationMessage } from "@/lib/security/password";
import type { InputHTMLAttributes, ReactNode } from "react";
import { useActionState, useState } from "react";

type SettingsProfile = {
  "First Name": string | null;
  "Last Name": string | null;
  age: number | null;
  email: string | null;
};

type SettingsDashboardProps = {
  accountCreatedAt: string | null;
  campusStatus: CampusStatus | null;
  holdingsCount: number;
  identitiesCount: number;
  lastSignInAt: string | null;
  linkedAuthProviders: LinkedAuthProviders;
  profile: SettingsProfile | null;
  tradesCount: number;
  userEmail: string;
};

const initialState: SettingsActionState = {};

function formatDate(value: string | null) {
  if (!value) {
    return "Not available";
  }

  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default function SettingsDashboard({
  accountCreatedAt,
  campusStatus,
  holdingsCount,
  identitiesCount,
  lastSignInAt,
  linkedAuthProviders,
  profile,
  tradesCount,
  userEmail,
}: SettingsDashboardProps) {
  const [profileState, profileAction, profilePending] = useActionState(
    updateProfile,
    initialState
  );
  const [emailState, emailAction, emailPending] = useActionState(
    updateEmail,
    initialState
  );
  const [passwordState, passwordAction, passwordPending] = useActionState(
    updatePassword,
    initialState
  );
  const [resetState, resetAction, resetPending] = useActionState(
    sendPasswordReset,
    initialState
  );
  const [campusState, campusAction, campusPending] = useActionState(
    requestCampusVerification,
    initialState
  );
  const [deleteState, deleteAction, deletePending] = useActionState(
    deleteAccount,
    initialState
  );
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [isEditingEmail, setIsEditingEmail] = useState(false);
  const [isEditingPassword, setIsEditingPassword] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const firstName = profile?.["First Name"] ?? "";
  const lastName = profile?.["Last Name"] ?? "";
  const age = profile?.age ?? "";
  const displayName = [firstName, lastName].filter(Boolean).join(" ") || "Trader";
  const isPasswordReady = !getPasswordValidationMessage(
    newPassword,
    confirmNewPassword
  );

  return (
    <div className="mt-6 grid gap-10 xl:grid-cols-[minmax(0,1fr)_360px]">
      <section>
        <section className="py-8">
          <SectionHeader
            actionLabel={isEditingProfile ? "Cancel" : "Update"}
            onAction={() => setIsEditingProfile((value) => !value)}
            title="Personal details"
          />

          {isEditingProfile ? (
            <form
              action={profileAction}
              className="mt-5 grid gap-x-5 gap-y-4 sm:grid-cols-2"
            >
              <Field
                defaultValue={firstName}
                label="First name"
                name="firstName"
                required
              />
              <Field
                defaultValue={lastName}
                label="Last name"
                name="lastName"
                required
              />
              <Field
                defaultValue={String(age)}
                label="Age"
                max="120"
                min="13"
                name="age"
                required
                type="number"
              />
              <FormMessage state={profileState} />
              <SubmitButton pending={profilePending}>Save profile</SubmitButton>
            </form>
          ) : (
            <div className="mt-5 divide-y divide-white/10">
              <InfoRow label="Name" value={displayName} />
              <InfoRow label="Email" value={userEmail || "Not set"} />
              <InfoRow label="Age" value={age ? String(age) : "Not set"} />
            </div>
          )}
        </section>

        <section className="py-8">
          <h2 className="text-2xl font-bold">Login and security</h2>
          <div className="mt-5 divide-y divide-white/10">
            <ActionRow
              actionLabel={isEditingEmail ? "Cancel" : "Update"}
              label="Email address"
              onAction={() => setIsEditingEmail((value) => !value)}
              value={userEmail || "Not set"}
            />
            {isEditingEmail ? (
              <div className="py-5">
                <form action={emailAction} className="max-w-xl space-y-4">
                  <Field
                    defaultValue={userEmail}
                    label="New email address"
                    name="email"
                    required
                    type="email"
                  />
                  <FormMessage state={emailState} />
                  <SubmitButton pending={emailPending}>Update email</SubmitButton>
                </form>
              </div>
            ) : null}

            <ActionRow
              actionLabel={isEditingPassword ? "Cancel" : "Update"}
              label="Password"
              onAction={() => setIsEditingPassword((value) => !value)}
              value="Use a reset link or update it from this device."
            />
            {isEditingPassword ? (
              <div className="py-5">
                <form action={passwordAction} className="max-w-xl space-y-4">
                  <Field
                    autoComplete="new-password"
                    label="New password"
                    minLength={10}
                    name="password"
                    onChange={(event) => setNewPassword(event.target.value)}
                    required
                    type="password"
                    value={newPassword}
                  />
                  <Field
                    autoComplete="new-password"
                    label="Confirm password"
                    minLength={10}
                    name="confirmPassword"
                    onChange={(event) =>
                      setConfirmNewPassword(event.target.value)
                    }
                    required
                    type="password"
                    value={confirmNewPassword}
                  />
                  <PasswordRequirements
                    confirmPassword={confirmNewPassword}
                    password={newPassword}
                  />
                  <FormMessage state={passwordState} />
                  <SubmitButton
                    disabled={!isPasswordReady}
                    pending={passwordPending}
                  >
                    Update password
                  </SubmitButton>
                </form>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-4 py-5">
              <div>
                <p className="font-black">Password reset</p>
                <p className="mt-1 text-sm font-semibold text-zinc-500">
                  Send a reset link to your current email.
                </p>
              </div>
              <form action={resetAction}>
                <SubmitButton pending={resetPending} variant="muted">
                  Email reset link
                </SubmitButton>
              </form>
              <FormMessage state={resetState} />
            </div>
          </div>
        </section>

        <section className="py-8">
          <h2 className="text-2xl font-bold">Campus arena</h2>
          <p className="mt-2 max-w-xl text-sm font-semibold leading-6 text-zinc-500">
            Verify a school email to enter private campus leaderboards and live
            competitions.
          </p>
          {campusStatus?.campus ? (
            <div className="mt-5 rounded-2xl border border-emerald-300/20 bg-emerald-300/[0.06] p-5">
              <p className="text-xs font-black uppercase tracking-[0.16em] text-emerald-300">
                Verified campus
              </p>
              <p className="mt-2 text-xl font-bold">{campusStatus.campus.name}</p>
              <p className="mt-1 text-sm font-semibold text-zinc-400">
                {campusStatus.campus.domain} - {campusStatus.verifiedEmail}
              </p>
            </div>
          ) : null}
          <form action={campusAction} className="mt-5 max-w-xl space-y-4">
            {campusStatus?.campus ? (
              <p className="text-sm font-semibold text-zinc-400">
                Need to switch schools? Verifying a new campus email confirms
                the switch and replaces current campus leaderboard access.
              </p>
            ) : null}
              <Field
                label={campusStatus?.campus ? "New school email address" : "School email address"}
                name="campusEmail"
                placeholder="you@university.edu"
                required
                type="email"
              />
              {campusStatus?.pendingEmail ? (
                <p className="text-xs font-semibold text-zinc-400">
                  Verification pending for {campusStatus.pendingEmail}.
                </p>
              ) : null}
              <FormMessage state={campusState} />
              <SubmitButton pending={campusPending}>
                {campusStatus?.campus ? "Verify and switch campus" : "Verify campus email"}
              </SubmitButton>
          </form>
        </section>

        <section className="py-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold">Product tour</h2>
              <p className="mt-2 max-w-xl text-sm font-semibold leading-6 text-zinc-500">
                Relaunch the StockZeo walkthrough whenever you want a quick
                refresher on dashboards, charts, and paper trades.
              </p>
            </div>
            <OnboardingModal
              trigger="Open onboarding"
              triggerClassName="rounded-full border border-white/15 px-4 py-2 text-xs font-black text-zinc-200 transition hover:bg-white/10"
            />
          </div>
        </section>

        <section className="border-t border-red-300/15 py-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold text-red-100">Delete account</h2>
              <p className="mt-2 max-w-xl text-sm font-semibold leading-6 text-zinc-500">
                Permanently remove your profile, portfolio, trades, campus
                access, achievements, and sign-in account.
              </p>
            </div>
            <button
              className="rounded-full border border-red-300/30 px-4 py-2 text-xs font-black text-red-100 transition hover:bg-red-300/10"
              onClick={() => setIsDeleteModalOpen(true)}
              type="button"
            >
              Delete account
            </button>
          </div>
          <FormMessage state={deleteState} />
        </section>

      </section>

      <aside className="self-start divide-y divide-white/10 rounded-2xl bg-[#191D2D] p-5 [&>section]:py-6 [&>section:first-child]:pt-0 [&>section:last-child]:pb-0">
        <SettingsCard title="Account">
          <div className="space-y-3 text-sm font-bold">
            <Row label="Created" value={formatDate(accountCreatedAt)} />
            <Row label="Last sign in" value={formatDate(lastSignInAt)} />
            <Row label="Login methods" value={String(identitiesCount || 1)} />
            <Row
              label="Connected"
              value={formatLinkedAuthProviders(linkedAuthProviders)}
            />
            <Row
              label="Google"
              value={linkedAuthProviders.google ? "Connected" : "Not connected"}
            />
            <Row
              label="Apple"
              value={linkedAuthProviders.apple ? "Connected" : "Not connected"}
            />
          </div>
        </SettingsCard>

        <SettingsCard title="Activity">
          <div className="grid grid-cols-2 gap-3">
            <MiniMetric label="Holdings" value={holdingsCount} />
            <MiniMetric label="Trades" value={tradesCount} />
          </div>
        </SettingsCard>
      </aside>

      {isDeleteModalOpen ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4">
          <div
            aria-modal="true"
            className="w-full max-w-md rounded-2xl border border-red-300/20 bg-[#111827] p-6 shadow-2xl"
            role="dialog"
          >
            <h2 className="text-2xl font-bold text-red-100">Delete account?</h2>
            <p className="mt-3 text-sm font-semibold leading-6 text-zinc-400">
              This cannot be undone. Your StockZeo auth account and all
              user-scoped app data will be deleted.
            </p>
            <form action={deleteAction} className="mt-5 space-y-4">
              <Field
                autoComplete="off"
                label='Type "DELETE" to confirm'
                name="confirmation"
                onChange={(event) => setDeleteConfirmation(event.target.value)}
                required
                value={deleteConfirmation}
              />
              <FormMessage state={deleteState} />
              <div className="flex flex-wrap justify-end gap-3">
                <button
                  className="rounded-[14px] border border-white/10 px-4 py-3 text-sm font-black text-zinc-200 transition hover:bg-white/[0.08]"
                  onClick={() => {
                    setDeleteConfirmation("");
                    setIsDeleteModalOpen(false);
                  }}
                  type="button"
                >
                  Cancel
                </button>
                <button
                  className="rounded-[14px] bg-red-400 px-4 py-3 text-sm font-black text-black transition hover:bg-red-300 disabled:cursor-not-allowed disabled:opacity-60"
                  disabled={deletePending || deleteConfirmation !== "DELETE"}
                  type="submit"
                >
                  {deletePending ? "Deleting..." : "Delete account"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function SectionHeader({
  actionLabel,
  onAction,
  title,
}: {
  actionLabel: string;
  onAction: () => void;
  title: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <h2 className="text-2xl font-bold">{title}</h2>
      <button
        className="rounded-full border border-white/15 px-4 py-2 text-xs font-black text-zinc-200 transition hover:bg-white/10"
        onClick={onAction}
        type="button"
      >
        {actionLabel}
      </button>
    </div>
  );
}

function ActionRow({
  actionLabel,
  label,
  onAction,
  value,
}: {
  actionLabel: string;
  label: string;
  onAction: () => void;
  value: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 py-5">
      <div>
        <p className="font-black">{label}</p>
        <p className="mt-1 text-sm font-semibold text-zinc-500">{value}</p>
      </div>
      <button
        className="rounded-full border border-white/15 px-4 py-2 text-xs font-black text-zinc-200 transition hover:bg-white/10"
        onClick={onAction}
        type="button"
      >
        {actionLabel}
      </button>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid gap-2 py-5 sm:grid-cols-[180px_minmax(0,1fr)]">
      <p className="text-xs font-black uppercase tracking-[0.14em] text-zinc-500">
        {label}
      </p>
      <p className="font-black text-zinc-100">{value}</p>
    </div>
  );
}

function SettingsCard({
  children,
  title,
}: {
  children: ReactNode;
  title: string;
}) {
  return (
    <section>
      <h2 className="text-lg font-bold">{title}</h2>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Field({
  label,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {
  label: string;
}) {
  return (
    <label className="block text-sm font-bold text-zinc-300">
      <span className="text-xs font-black uppercase tracking-[0.14em] text-zinc-500">
        {label}
      </span>
      <input
        className="mt-2 w-full rounded-[14px] border border-white/10 bg-black/20 px-4 py-3 text-base font-bold text-white outline-none transition placeholder:text-zinc-600 focus:border-emerald-300"
        {...props}
      />
    </label>
  );
}

function SubmitButton({
  children,
  disabled = false,
  pending,
  variant = "primary",
}: {
  children: ReactNode;
  disabled?: boolean;
  pending: boolean;
  variant?: "muted" | "primary";
}) {
  return (
    <button
      className={`rounded-[14px] px-4 py-3 text-sm font-black transition disabled:cursor-not-allowed disabled:opacity-60 ${
        variant === "primary"
          ? "bg-emerald-300 text-black hover:bg-emerald-200"
          : "border border-white/10 bg-white/[0.06] text-zinc-200 hover:bg-white/[0.1]"
      }`}
      disabled={pending || disabled}
      type="submit"
    >
      {pending ? "Saving..." : children}
    </button>
  );
}

function FormMessage({ state }: { state: SettingsActionState }) {
  if (!state.message) {
    return null;
  }

  return (
    <p
      className={`rounded-[14px] border px-4 py-3 text-sm font-bold sm:col-span-2 ${
        state.status === "success"
          ? "border-emerald-300/20 bg-emerald-300/10 text-emerald-100"
          : "border-red-300/20 bg-red-300/10 text-red-100"
      }`}
    >
      {state.message}
    </p>
  );
}

function MiniMetric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-[15px] p-3 text-center">
      <p className="text-2xl font-black text-[#579EBF]">{value}</p>
      <p className="mt-1 text-[10px] font-black uppercase tracking-[0.12em] text-zinc-500">
        {label}
      </p>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-zinc-500">{label}</span>
      <span className="text-right text-zinc-100">{value}</span>
    </div>
  );
}
