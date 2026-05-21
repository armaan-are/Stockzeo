import { redirect } from "next/navigation";

export default function SupportPage() {
  redirect(process.env.NEXT_PUBLIC_SUPPORT_DOCS_URL ?? "http://localhost:3001/");
}
