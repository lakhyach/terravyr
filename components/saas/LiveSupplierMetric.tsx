"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export function LiveSupplierMetric({ initialCount }: { initialCount: number }) {
  const [count, setCount] = useState(initialCount);

  useEffect(() => {
    let requestVersion = 0;
    const refreshCount = async () => {
      const version = ++requestVersion;
      try {
        const response = await fetch("/api/dashboard/metrics", {
          cache: "no-store",
          headers: { accept: "application/json" },
        });
        if (!response.ok) return;
        const data = (await response.json()) as { supplierCount?: unknown };
        if (version === requestVersion && typeof data.supplierCount === "number") {
          setCount(data.supplierCount);
        }
      } catch {
        // The server rendered value remains available if the live request fails.
      }
    };

    const onRealtime = (event: Event) => {
      const detail = (event as CustomEvent<{ type?: string }>).detail;
      if (detail?.type?.startsWith("supplier.")) void refreshCount();
    };
    window.addEventListener("terravyr:realtime", onRealtime);
    return () => window.removeEventListener("terravyr:realtime", onRealtime);
  }, []);

  return (
    <Link
      href="/suppliers"
      className="block rounded-sm bg-white p-5 text-zinc-950 transition-transform duration-200 ease-out transform-gpu hover:-translate-y-0.5"
    >
      <p className="text-xs font-black uppercase tracking-[0.18em] text-zinc-400">Supplier records</p>
      <div className="space-font mt-3 text-3xl font-medium tracking-tighter" data-testid="dashboard-supplier-count">
        {count.toLocaleString("en")}
      </div>
      <p className="mt-2 text-sm font-medium leading-relaxed text-zinc-500">
        Active suppliers tracked across your supply chain.
      </p>
    </Link>
  );
}
