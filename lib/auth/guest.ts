type GuestAwareUser = {
  is_anonymous?: boolean;
} | null | undefined;

export function isAnonymousUser(user: GuestAwareUser) {
  return user?.is_anonymous === true;
}

export const GUEST_ACCOUNT_REQUIRED_MESSAGE =
  "Create a free account to use this feature and save your progress.";
