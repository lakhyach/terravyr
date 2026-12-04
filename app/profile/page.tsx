import type { Metadata } from "next";
import { revalidatePath } from "next/cache";
import { AppShell, PageHeader } from "@/components/saas/AppShell";
import { getPrisma } from "@/lib/db";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Profile",
  description:
    "Manage personal profile details, avatar, display name, bio, language, timezone, and review preferences.",
  robots: { index: false, follow: false },
};

function preference(value: unknown, key: string, fallback: string) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return fallback;
  const record = value as Record<string, unknown>;
  return typeof record[key] === "string" ? record[key] : fallback;
}

export default async function ProfilePage() {
  const user = await requireUser();
  const prisma = getPrisma();
  const profile = await prisma.user.findUniqueOrThrow({
    where: { id: user.id },
  });

  async function updateProfile(formData: FormData) {
    "use server";
    const currentUser = await requireUser();
    const tx = getPrisma();
    const name = String(formData.get("name") || "").trim();
    const image = String(formData.get("image") || "").trim();
    const bio = String(formData.get("bio") || "").trim();
    const timezone = String(formData.get("timezone") || "UTC").trim() || "UTC";
    const language = String(formData.get("language") || "en").trim() || "en";
    const reviewRhythm = String(formData.get("reviewRhythm") || "weekly");
    const evidenceDigest = String(formData.get("evidenceDigest") || "daily");

    if (name.length < 2) return;

    await tx.$transaction([
      tx.user.update({
        where: { id: currentUser.id },
        data: {
          name,
          image: image || null,
          bio: bio || null,
          timezone,
          language,
          profilePreferences: {
            reviewRhythm,
            evidenceDigest,
          },
        },
      }),
      tx.auditLog.create({
        data: {
          workspaceId: currentUser.workspaceId,
          userId: currentUser.id,
          action: "profile.updated",
          entity: "user",
          metadata: { target: currentUser.email },
        },
      }),
    ]);

    revalidatePath("/profile");
    revalidatePath("/account");
    revalidatePath("/settings");
  }

  return (
    <AppShell active="/profile">
      <PageHeader
        eyebrow="Profile"
        title="Personal operating context."
        copy="Keep reviewer identity, timezone, language, and evidence-review cadence current for workspace collaboration."
      />
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-sm bg-white p-6 lg:col-span-7">
          <p className="text-sm text-zinc-400">Profile details</p>
          <form action={updateProfile} className="mt-6 grid gap-4">
            <label className="text-xs font-bold uppercase tracking-wider text-zinc-400">
              Display name
              <input
                name="name"
                defaultValue={profile.name || user.name}
                className="mt-2 w-full rounded-sm border border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-medium text-zinc-950 outline-none"
              />
            </label>
            <label className="text-xs font-bold uppercase tracking-wider text-zinc-400">
              Avatar URL
              <input
                name="image"
                defaultValue={profile.image || ""}
                placeholder="https://..."
                className="mt-2 w-full rounded-sm border border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-medium text-zinc-950 outline-none"
              />
            </label>
            <label className="text-xs font-bold uppercase tracking-wider text-zinc-400">
              Bio
              <textarea
                name="bio"
                defaultValue={profile.bio || ""}
                rows={4}
                className="mt-2 w-full rounded-sm border border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-medium leading-relaxed text-zinc-950 outline-none"
              />
            </label>
            <div className="grid gap-4 md:grid-cols-2">
              <label className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                Timezone
                <input
                  name="timezone"
                  defaultValue={profile.timezone}
                  className="mt-2 w-full rounded-sm border border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-medium text-zinc-950 outline-none"
                />
              </label>
              <label className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                Language
                <select
                  name="language"
                  defaultValue={profile.language}
                  className="mt-2 w-full rounded-sm border border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-medium text-zinc-950 outline-none"
                >
                  <option value="en">English</option>
                  <option value="hi">Hindi</option>
                  <option value="fr">French</option>
                  <option value="de">German</option>
                  <option value="es">Spanish</option>
                </select>
              </label>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <label className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                Review rhythm
                <select
                  name="reviewRhythm"
                  defaultValue={preference(profile.profilePreferences, "reviewRhythm", "weekly")}
                  className="mt-2 w-full rounded-sm border border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-medium text-zinc-950 outline-none"
                >
                  <option value="daily">Daily review</option>
                  <option value="weekly">Weekly review</option>
                  <option value="exception-only">Exception only</option>
                </select>
              </label>
              <label className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                Evidence digest
                <select
                  name="evidenceDigest"
                  defaultValue={preference(profile.profilePreferences, "evidenceDigest", "daily")}
                  className="mt-2 w-full rounded-sm border border-zinc-100 bg-zinc-50 px-4 py-3 text-sm font-medium text-zinc-950 outline-none"
                >
                  <option value="realtime">Real-time</option>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                </select>
              </label>
            </div>
            <button className="mt-2 w-fit rounded-full bg-green-900 px-5 py-3 text-xs font-black uppercase tracking-wider text-white">
              Save profile
            </button>
          </form>
        </section>
        <section className="rounded-sm bg-green-950 p-6 text-white lg:col-span-5">
          <p className="text-sm text-green-100/60">Reviewer identity</p>
          <div className="mt-8 center-item size-24 rounded-full bg-green-800 text-3xl font-bold">
            {(profile.name || user.name).slice(0, 2).toUpperCase()}
          </div>
          <h2 className="mt-8 text-5xl font-medium tracking-tighter">{profile.name || user.name}</h2>
          <p className="mt-4 text-sm font-medium leading-relaxed text-green-50/70">
            {profile.bio || "Add a reviewer bio so collaborators can understand your role in evidence, audit, and buyer readiness workflows."}
          </p>
          <div className="mt-8 grid gap-3 text-sm font-medium text-green-50/70">
            <p>{profile.email}</p>
            <p>{profile.timezone} · {profile.language}</p>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
