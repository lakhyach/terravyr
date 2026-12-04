import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { brand } from "@/lib/brand";

export const metadata: Metadata = {
  title: "Workspace Creation Unavailable",
  description: "Terravyr is a portfolio prototype; workspace signup is not currently available.",
  robots: { index: false, follow: false },
};

export default function SignUpPage() {
  return (
    <main className="cinematic-auth-shell min-h-screen bg-[#f7f8f4] text-zinc-950">
      <div className="container mx-auto grid min-h-screen items-center gap-12 px-6 py-12 lg:grid-cols-12">
        <section className="lg:col-span-6">
          <Link href="/" className="text-4xl font-medium tracking-tighter text-green-950">{brand.name}</Link>
          <p className="mt-12 text-sm text-zinc-400">Portfolio prototype</p>
          <h1 className="mt-5 text-6xl font-medium leading-[0.9] tracking-tighter md:text-8xl">Workspace signup is not open.</h1>
        </section>
        <section className="rounded-sm bg-white p-6 lg:col-span-6 lg:p-10">
          <p className="text-sm leading-relaxed text-zinc-600">
            Terravyr is not accepting accounts or customer data. Production deployment, database migrations, and operating controls are still incomplete. Use the static product walkthrough to explore the interface.
          </p>
          <Link href="/demo" className="mt-8 inline-flex items-center gap-2 rounded-full bg-green-900 px-6 py-4 text-xs font-black uppercase tracking-wider text-white">
            Explore the prototype <ArrowUpRight className="size-4" />
          </Link>
        </section>
      </div>
    </main>
  );
}
