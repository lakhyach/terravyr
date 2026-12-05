import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { brand } from "@/lib/brand";
import { PasswordField } from "@/components/auth/PasswordField";

export const metadata: Metadata = {
  title: "Sign In",
  description:
    "Sign in to Terravyr to manage suppliers, plots, evidence, reports, billing, APIs, and regulated trade workflows.",
  robots: { index: false, follow: false },
};

export default function SignInPage() {
  return (
    <main className="cinematic-auth-shell min-h-screen bg-green-950 text-white" data-surface="signin">
      <div className="grid min-h-screen lg:grid-cols-12">
        <section className="relative hidden overflow-hidden lg:col-span-7 lg:block">
          <div className="absolute inset-0 bg-[url('/images/webp/terravyr-hero-custom-3.webp')] bg-cover bg-center opacity-60" />
          <div className="absolute inset-0 bg-linear-to-tr from-green-950 via-green-950/50 to-transparent" />
          <div className="relative z-10 flex h-full flex-col justify-end p-12">
            <p className="text-sm text-green-100/70">Secure workspace</p>
            <h1 className="mt-5 max-w-3xl text-7xl font-medium leading-[0.9] tracking-tighter">
              Enter the evidence layer for regenerative trade.
            </h1>
          </div>
        </section>
        <section className="flex items-center justify-center px-6 py-12 lg:col-span-5">
          <div className="w-full max-w-md">
            <Link href="/" className="inline-flex items-center gap-3 text-4xl font-medium tracking-tighter">
              <Image src="/showcase/brand-symbol.svg" alt="" width={40} height={40} priority />
              <span>{brand.name}</span>
            </Link>
            <p className="mt-5 text-sm font-medium leading-relaxed text-green-50/70">
              Sign in to manage suppliers, plots, evidence, audit packs, and billing.
            </p>
            <form action="/api/auth/signin" method="post" className="mt-10 grid gap-4">
              <label className="text-xs font-black uppercase tracking-[0.18em] text-green-100/50">
                Work email
                <input
                  name="email"
                  type="email"
                  required
                  placeholder="asha@company.com"
                  autoComplete="email"
                  className="mt-2 w-full rounded-sm border border-white/10 bg-white/10 px-5 py-4 text-sm font-medium text-white outline-none"
                />
              </label>
              <label className="text-xs font-black uppercase tracking-[0.18em] text-green-100/50">
                Password
                <PasswordField
                  name="password"
                  required
                  placeholder="Your password"
                  autoComplete="current-password"
                  inputClassName="w-full rounded-sm border border-white/10 bg-white/10 px-5 py-4 pr-12 text-sm font-medium text-white outline-none"
                  buttonClassName="absolute right-2.5 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-md text-green-50/80 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-300 focus-visible:ring-offset-1 focus-visible:ring-offset-green-950"
                />
              </label>
              <button className="mt-4 rounded-full bg-white px-6 py-4 text-xs font-black uppercase tracking-wider text-zinc-950 transition-all hover:-translate-y-1">
                Sign In
              </button>
            </form>
            <p className="mt-6 text-sm text-green-50/60">
              <Link href="/password-reset" className="text-white/80 underline hover:text-white">
                Forgot your password?
              </Link>
            </p>
            <p className="mt-3 text-sm text-green-50/60">
              New to Terravyr?{" "}
              <Link href="/signup" className="text-white underline">
                Create a workspace
              </Link>
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
