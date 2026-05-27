import type { Metadata } from "next";

export const metadata: Metadata = {
  title: {
    default: "Stockzeo Support",
    template: "%s | Stockzeo Support",
  },
  description: "Help, operations, and safety docs for Stockzeo.",
};

export default function SupportLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
