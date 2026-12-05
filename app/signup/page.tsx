import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { brand } from "@/lib/brand";
import { PasswordField } from "@/components/auth/PasswordField";

export const metadata: Metadata = {
  title: "Create Workspace",
  description:
    "Create a Terravyr workspace to start supplier onboarding, evidence collection, AI extraction, and audit-pack generation.",
};

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string | string[] }>;
}) {
  const params = await searchParams;
  const initialEmail = Array.isArray(params.email) ? params.email[0] : params.email || "";

  return (
    <main className="cinematic-auth-shell min-h-screen bg-[#f7f8f4] text-zinc-950" data-surface="signup">
      <div className="container mx-auto grid min-h-screen items-center gap-12 px-6 py-12 lg:grid-cols-12">
        <section className="lg:col-span-6">
          <Link href="/" className="inline-flex items-center gap-3 text-4xl font-medium tracking-tighter text-green-950">
            <Image src="/showcase/brand-symbol.svg" alt="" width={40} height={40} priority />
            <span>{brand.name}</span>
          </Link>
          <p className="mt-12 text-sm text-zinc-400">Workspace creation</p>
          <h1 className="mt-5 text-7xl font-medium leading-[0.9] tracking-tighter md:text-8xl">
            Start with one corridor. Scale into the evidence graph.
          </h1>
        </section>
        <section className="rounded-sm bg-white p-6 lg:col-span-6 lg:p-10">
          <form action="/api/auth/signup" method="post" className="grid gap-5">
            {[
              ["name", "Your name", "Asha Raman", "text"],
              ["email", "Work email", "asha@company.com", "email"],
              ["password", "Password", "Minimum 10 characters", "password"],
              ["company", "Company", "Your export company", "text"],
              ["commodity", "Primary commodity", "Coffee + cocoa", "text"],
              ["region", "Primary region", "India-first global corridors", "text"],
            ].map(([name, label, placeholder, type]) => (
              <label key={name} className="text-xs font-black uppercase tracking-[0.18em] text-zinc-400">
                {label}
                {type === "password" ? (
                  <PasswordField
                    name={name}
                    required
                    minLength={10}
                    placeholder={placeholder}
                    autoComplete="new-password"
                    inputClassName="w-full rounded-sm border border-zinc-100 bg-zinc-50 px-5 py-4 pr-12 text-sm font-medium text-zinc-950 outline-none"
                  />
                ) : (
                  <input
                    name={name}
                    type={type}
                    required
                    defaultValue={name === "email" ? initialEmail : undefined}
                    placeholder={placeholder}
                    autoComplete={
                      name === "email"
                        ? "email"
                        : name === "name"
                          ? "name"
                          : name === "company"
                            ? "organization"
                            : "off"
                    }
                    className="mt-2 w-full rounded-sm border border-zinc-100 bg-zinc-50 px-5 py-4 text-sm font-medium text-zinc-950 outline-none"
                  />
                )}
              </label>
            ))}
            <button className="mt-4 rounded-full bg-green-900 px-6 py-4 text-xs font-black uppercase tracking-wider text-white transition-all hover:-translate-y-1">
              Create Workspace
            </button>
          </form>
          <p className="mt-8 text-sm text-zinc-500">
            Already have a workspace?{" "}
            <Link href="/signin" className="text-green-900 underline">
              Sign in
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
}
