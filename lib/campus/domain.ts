export type CampusIdentity = {
  domain: string;
  fallbackName: string;
};

export function getCampusIdentityFromEmail(email?: string | null) {
  const domain = email?.trim().toLowerCase().split("@").at(-1) ?? "";
  const parts = domain.split(".").filter(Boolean);
  const eduIndex = parts.lastIndexOf("edu");

  if (eduIndex < 1 || eduIndex !== parts.length - 1) {
    return null;
  }

  const campusDomain = `${parts[eduIndex - 1]}.edu`;

  return {
    domain: campusDomain,
    fallbackName: parts[eduIndex - 1].toUpperCase(),
  } satisfies CampusIdentity;
}

export function getCampusDisplayName(
  identity: CampusIdentity,
  mappedName?: string | null
) {
  return mappedName?.trim() || identity.fallbackName;
}
