type ProviderIdentity = {
  provider?: string | null;
};

type UserWithProviders = {
  app_metadata?: {
    provider?: string | null;
    providers?: string[] | null;
  } | null;
  identities?: ProviderIdentity[] | null;
};

export type LinkedAuthProviders = {
  apple: boolean;
  google: boolean;
  labels: string[];
};

function normalizeProvider(provider: string | null | undefined) {
  return provider?.trim().toLowerCase() || "";
}

export function getLinkedAuthProviders(
  user: UserWithProviders | null | undefined
): LinkedAuthProviders {
  const providers = new Set<string>();

  for (const identity of user?.identities ?? []) {
    const provider = normalizeProvider(identity.provider);

    if (provider) {
      providers.add(provider);
    }
  }

  const metadataProviders = user?.app_metadata?.providers;

  if (Array.isArray(metadataProviders)) {
    for (const provider of metadataProviders) {
      providers.add(normalizeProvider(provider));
    }
  }

  providers.add(normalizeProvider(user?.app_metadata?.provider));
  providers.delete("");

  const linked = {
    apple: providers.has("apple"),
    google: providers.has("google"),
  };

  return {
    ...linked,
    labels: [
      linked.google ? "Google" : null,
      linked.apple ? "Apple" : null,
    ].filter((label): label is string => Boolean(label)),
  };
}

export function formatLinkedAuthProviders(providers: LinkedAuthProviders) {
  return providers.labels.length ? providers.labels.join(", ") : "Email only";
}
