import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { brand } from "@/lib/brand";

export const metadata: Metadata = {
  title: "Workspace Access Unavailable",
  description: "Terravyr is a portfolio prototype; authenticated workspace access is not currently available.",
  robots: { index: false, follow: false },
};

export default function SignInPage() {
  return (
    <main className="cinematic-auth-shell min-h-screen bg-green-950 text-white">
      <div className="mx-auto grid min-h-screen max-w-6xl items-center gap-12 px-6 py-12 lg:grid-cols-12">
        <section className="lg:col-span-7">
          <Link href="/" className="text-4xl font-medium tracking-tighter">{brand.name}</Link>
          <p className="mt-12 text-sm text-green-100/60">Portfolio prototype</p>
          <h1 className="mt-5 text-6xl font-medium leading-[0.9] tracking-tighter md:text-8xl">Workspace access is not available.</h1>
        </section>
        <section className="rounded-sm bg-white p-7 text-zinc-950 lg:col-span-5">
          <p className="text-sm leading-relaxed text-zinc-600">
            Terravyr is not operating as a production service. Existing accounts, password reset, and workspace data access are not available through this portfolio site.
          </p>
          <Link href="/demo" className="mt-8 inline-flex items-center gap-2 rounded-full bg-green-900 px-6 py-4 text-xs font-black uppercase tracking-wider text-white">
            Explore the prototype <ArrowUpRight className="size-4" />
          </Link>
        </section>
      </div>
    </main>
  );
}
