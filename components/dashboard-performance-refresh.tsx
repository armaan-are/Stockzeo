"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

const REFRESH_INTERVAL_MS = 5 * 60 * 1000;

export default function DashboardPerformanceRefresh() {
  const router = useRouter();

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      router.refresh();
    }, REFRESH_INTERVAL_MS);

    return () => window.clearInterval(intervalId);
  }, [router]);

  return (
    <p className="mt-2 text-xs font-semibold text-zinc-500">
      Updates every 5 minutes
    </p>
  );
}
