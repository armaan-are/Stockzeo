export type PasswordRequirement = {
  label: string;
  test: (password: string) => boolean;
};

export const passwordRequirements: PasswordRequirement[] = [
  {
    label: "At least 10 characters",
    test: (password) => password.length >= 10,
  },
  {
    label: "One uppercase letter",
    test: (password) => /[A-Z]/.test(password),
  },
  {
    label: "One lowercase letter",
    test: (password) => /[a-z]/.test(password),
  },
  {
    label: "One number",
    test: (password) => /[0-9]/.test(password),
  },
  {
    label: "One symbol",
    test: (password) => /[^A-Za-z0-9]/.test(password),
  },
];

export function getPasswordValidationMessage(
  password: string,
  confirmPassword?: string
) {
  const failedRequirement = passwordRequirements.find(
    (requirement) => !requirement.test(password)
  );

  if (failedRequirement) {
    return failedRequirement.label;
  }

  if (confirmPassword !== undefined && password !== confirmPassword) {
    return "Passwords do not match";
  }

  return "";
}
