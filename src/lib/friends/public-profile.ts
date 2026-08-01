export type PublicFriendProfile = {
  auth_user_id: string | null;
  "First Name": string | null;
  "Last Name": string | null;
};

export const PUBLIC_FRIEND_PROFILE_SELECT =
  'auth_user_id,"First Name","Last Name"' as const;

export function toPublicFriendProfile(
  profile: PublicFriendProfile
): PublicFriendProfile {
  return {
    auth_user_id: profile.auth_user_id,
    "First Name": profile["First Name"],
    "Last Name": profile["Last Name"],
  };
}
