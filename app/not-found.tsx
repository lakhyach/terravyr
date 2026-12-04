import Link from "next/link";
import { ArrowUpRight, Compass, Home } from "lucide-react";

export default function NotFound() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-green-950 text-white">
      <div className="absolute inset-0 bg-[url('/images/webp/terravyr-hero-custom-3.webp')] bg-cover bg-center opacity-35" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_30%,rgba(216,255,159,0.16),transparent_32%),linear-gradient(180deg,rgba(4,31,17,0.62),#03170c)]" />
      <div className="absolute left-1/2 top-1/2 h-[80vmin] w-[80vmin] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/10 animate-[spin_24s_linear_infinite]" />
      <section className="container relative z-10 mx-auto flex min-h-screen flex-col justify-end px-6 pb-16 pt-32 md:px-12">
        <p className="text-sm text-green-100/60">Page not found</p>
        <h1 className="mt-6 text-[30vw] font-medium leading-[0.75] tracking-tighter text-white/90 md:text-[16rem]">
          404
        </h1>
        <div className="mt-8 grid gap-6 lg:grid-cols-12">
          <p className="max-w-xl text-4xl font-medium leading-none tracking-tighter lg:col-span-6">
            We couldn&apos;t find the page you&apos;re looking for. It may have moved, or the link may be out of date.
          </p>
          <div className="grid gap-3 lg:col-span-6">
            <Link href="/" className="center-item justify-between rounded-full bg-white px-6 py-4 text-sm font-black uppercase tracking-wider text-green-950">
              <span className="center-item gap-2"><Home className="size-4" /> Return Home</span>
              <ArrowUpRight className="size-4" />
            </Link>
            <Link href="/search" className="center-item justify-between rounded-full border border-white/20 px-6 py-4 text-sm font-black uppercase tracking-wider text-white">
              <span className="center-item gap-2"><Compass className="size-4" /> Search Terravyr</span>
              <ArrowUpRight className="size-4" />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
