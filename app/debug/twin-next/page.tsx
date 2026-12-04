import { IndustrialModelScene } from "@/components/saas/IndustrialModelScene";
import { redirect } from "next/navigation";
import { hasWorkspaceRole, requireUser } from "@/lib/session";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  path: "/debug/twin-next",
  title: "Operational Intelligence View — Debug",
  description: "Internal debug viewer for the deterministic Terravyr operational intelligence view.",
  noIndex: true,
});

export const dynamic = "force-dynamic";

export default async function TwinNextDebugPage() {
  // Internal tooling: require an admin/owner session before exposing the raw
  // twin debug scene. Without this the route was publicly reachable and leaked
  // internal twin artifacts to anonymous visitors.
  //
  // The user MUST be assigned to a local binding (not `await requireUser();
  // return <jsx>`). Next's SWC minifier collapses a bare `await`-then-return
  // into `return await requireUser(), jsx`, and when requireUser() internally
  // throws the NEXT_REDIRECT from redirect() that throw becomes the discarded
  // first operand of the comma expression, so the redirect is swallowed and the
  // page renders for anonymous visitors. Binding the result forces SWC to keep
  // the throw on its own statement. The proxy also gate-keeps /debug at the edge
  // as defense in depth.
  const user = await requireUser();
  if (!hasWorkspaceRole(user, ["admin"])) {
    redirect("/dashboard");
    return null;
  }

  return (
    <main style={{ minHeight: "100vh", background: "#0b1110", color: "#eaf3ee", padding: 24 }}>
      <section style={{ height: "calc(100vh - 48px)", border: "1px solid rgba(255,255,255,0.18)" }}>
        <IndustrialModelScene
          modelPath="/terravyr_twin_next.glb"
          manifestPath="/terravyr_twin_next.manifest.json"
        />
      </section>
    </main>
  );
}
