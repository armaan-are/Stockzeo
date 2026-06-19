import LoginPage from "@/app/login/page";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  robots: {
    follow: false,
    index: false,
  },
  title: "Sign On",
};

export default LoginPage;
