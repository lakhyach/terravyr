import type { Metadata } from "next";
import { revalidatePath } from "next/cache";
import { AppShell, PageHeader } from "@/components/saas/AppShell";
import { InlineAction, InviteMemberForm } from "@/components/saas/EnterpriseClient";
import { getPrisma } from "@/lib/db";
import { hasWorkspaceRole, requireUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Members",
  description:
    "Invite members, review workspace roles, adjust permissions, and manage collaboration access.",
  robots: { index: false, follow: false },
};

function formatDate(value?: Date | null) {
  return value ? value.toISOString().slice(0, 10) : "Not recorded";
}

const roleDescriptions = [
  ["Owner", "Full workspace, billing, member, developer, and security control."],
  ["Admin", "Manage workspace operations, billing, API, invites, and evidence governance."],
  ["Analyst", "Create suppliers, plots, evidence, AI jobs, reports, and operational workflows."],
  ["Viewer", "Review workspace state, evidence readiness, activity, and reports."],
];

export default async function MembersPage() {
  const user = await requireUser();
  const canInvite = hasWorkspaceRole(user, ["admin"]);
  const canChangeRoles = hasWorkspaceRole(user, ["owner"]);
  const prisma = getPrisma();
  const workspace = await prisma.workspace.findUniqueOrThrow({
    where: { id: user.workspaceId },
    include: {
      memberships: {
        include: { user: true },
        orderBy: { id: "asc" },
      },
      invites: {
        orderBy: { createdAt: "desc" },
        take: 12,
      },
    },
  });

  async function updateRole(formData: FormData) {
    "use server";
    const currentUser = await requireUser();
    if (!hasWorkspaceRole(currentUser, ["owner"])) return;
    const tx = getPrisma();
    const membershipId = String(formData.get("membershipId") || "");
    const role = String(formData.get("role") || "VIEWER").toUpperCase();

    if (!["OWNER", "ADMIN", "ANALYST", "VIEWER"].includes(role)) return;

    const membership = await tx.membership.findFirst({
      where: {
        id: membershipId,
        workspaceId: currentUser.workspaceId,
      },
      include: { user: true },
    });

    if (!membership) return;
    if (membership.userId === currentUser.id && role !== "OWNER") return;

    const ownerCount = await tx.membership.count({
      where: {
        workspaceId: currentUser.workspaceId,
        role: "OWNER",
      },
    });

    if (membership.role === "OWNER" && role !== "OWNER" && ownerCount <= 1) return;

    await tx.$transaction([
      tx.membership.update({
        where: { id: membershipId },
        data: { role: role as "OWNER" | "ADMIN" | "ANALYST" | "VIEWER" },
      }),
      tx.auditLog.create({
        data: {
          workspaceId: currentUser.workspaceId,
          userId: currentUser.id,
          action: "member.role_updated",
          entity: "membership",
          metadata: { target: membership.user.email, role },
        },
      }),
    ]);

    revalidatePath("/members");
    revalidatePath("/settings");
  }

  return (
    <AppShell active="/members">
      <PageHeader
        eyebrow="Members"
        title="Access management for the evidence workspace."
        copy="Invite collaborators, review active roles, and keep supplier, evidence, billing, API, and audit actions governed."
      />
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-sm bg-green-950 p-6 text-white lg:col-span-5">
          <p className="text-sm text-green-100/60">Invite members</p>
          <h2 className="mt-4 text-5xl font-medium tracking-tighter">Controlled collaboration.</h2>
          {canInvite ? (
            <InviteMemberForm />
          ) : (
            <p className="mt-6 rounded-sm bg-white/10 p-4 text-sm font-medium leading-relaxed text-green-50/70">
              Admin access is required to invite teammates.
            </p>
          )}
          <div className="mt-8 grid gap-3">
            {workspace.invites.map((invite) => (
              <div key={invite.id} className="rounded-sm bg-white/10 p-4 text-sm font-medium">
                <div className="flex justify-between gap-4">
                  <span>{invite.email}</span>
                  <span className="text-green-100/50">{invite.status}</span>
                </div>
                <p className="mt-2 text-xs uppercase tracking-wider text-green-100/50">
                  {invite.role.charAt(0).toUpperCase() + invite.role.slice(1).toLowerCase()} · expires {formatDate(invite.expiresAt)}
                </p>
              </div>
            ))}
            {!workspace.invites.length && (
              <p className="rounded-sm bg-white/10 p-4 text-sm font-medium text-green-50/70">
                No invitations have been created.
              </p>
            )}
          </div>
        </section>

        <section className="rounded-sm bg-white p-6 lg:col-span-7">
          <p className="text-sm text-zinc-400">Active members</p>
          <div className="mt-6 grid gap-3">
            {workspace.memberships.map((membership) => (
              <form
                key={membership.id}
                action={updateRole}
                className="grid gap-3 border-t border-zinc-100 py-5 text-sm font-medium md:grid-cols-12 md:items-center"
              >
                <input type="hidden" name="membershipId" value={membership.id} />
                <div className="md:col-span-5">
                  <p className="text-zinc-950">{membership.user.name || membership.user.email}</p>
                  <p className="mt-1 text-xs text-zinc-400">{membership.user.email}</p>
                </div>
                <select
                  name="role"
                  defaultValue={membership.role}
                  disabled={!canChangeRoles}
                  className="rounded-full border border-zinc-100 bg-zinc-50 px-4 py-2 text-sm text-zinc-950 md:col-span-3"
                >
                  <option value="OWNER">Owner</option>
                  <option value="ADMIN">Admin</option>
                  <option value="ANALYST">Analyst</option>
                  <option value="VIEWER">Viewer</option>
                </select>
                <span className="text-zinc-400 md:col-span-2">{membership.role.charAt(0).toUpperCase() + membership.role.slice(1).toLowerCase()}</span>
                {canChangeRoles && (
                  <div className="md:col-span-2">
                    <InlineAction label="Update" />
                  </div>
                )}
              </form>
            ))}
          </div>
        </section>

        <section className="rounded-sm bg-white p-6 lg:col-span-12">
          <p className="text-sm text-zinc-400">Permissions</p>
          <div className="mt-6 grid gap-4 md:grid-cols-4">
            {roleDescriptions.map(([role, description]) => (
              <article key={role} className="rounded-sm bg-zinc-50 p-5">
                <p className="text-[10px] font-black uppercase tracking-[0.18em] text-zinc-400">{role}</p>
                <p className="mt-4 text-sm font-medium leading-relaxed text-zinc-600">{description}</p>
              </article>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
