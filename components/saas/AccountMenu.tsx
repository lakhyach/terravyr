"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bell,
  Building2,
  ChevronDown,
  LogOut,
  Settings,
  ShieldCheck,
  User,
  Users,
} from "lucide-react";
import type { SessionUser } from "@/lib/session";
import { cn } from "@/lib/utils";

const menuItems = [
  { href: "/account", label: "Account", icon: User },
  { href: "/profile", label: "Profile", icon: User },
  { href: "/workspace", label: "Workspace", icon: Building2 },
  { href: "/members", label: "Members", icon: Users },
  { href: "/notifications", label: "Notifications", icon: Bell },
  { href: "/account/security", label: "Security", icon: ShieldCheck },
  { href: "/settings", label: "Settings", icon: Settings },
];

function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function AccountMenu({ user }: { user: SessionUser }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const firstLinkRef = useRef<HTMLAnchorElement | null>(null);

  useEffect(() => {
    if (!open) return undefined;

    const getMenuItems = () => Array.from(menuRef.current?.querySelectorAll<HTMLElement>("[role='menuitem']") || []);

    const handlePointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
        return;
      }

      if (event.key === "ArrowDown" && document.activeElement?.getAttribute("aria-haspopup") === "menu") {
        event.preventDefault();
        firstLinkRef.current?.focus();
        return;
      }

      if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
        return;
      }

      const items = getMenuItems();
      if (!items.length || !menuRef.current?.contains(document.activeElement)) return;

      event.preventDefault();
      const activeIndex = items.indexOf(document.activeElement as HTMLElement);
      const nextIndex =
        event.key === "Home"
          ? 0
          : event.key === "End"
            ? items.length - 1
            : event.key === "ArrowUp"
              ? activeIndex <= 0
                ? items.length - 1
                : activeIndex - 1
              : activeIndex === -1 || activeIndex >= items.length - 1
                ? 0
                : activeIndex + 1;
      items[nextIndex]?.focus();
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="terravyr-account-menu"
        onClick={() => setOpen((value) => !value)}
        className="center-item gap-1 rounded-full border border-zinc-300 bg-white px-3 py-2 text-sm font-bold text-zinc-950"
      >
        <span className="center-item size-8 rounded-full bg-green-950 text-xs text-white">{initials(user.name)}</span>
        <ChevronDown className={cn("size-3 transition-transform", open && "rotate-180")} />
        <span className="sr-only">Open account menu</span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            ref={menuRef}
            id="terravyr-account-menu"
            role="menu"
            aria-label="Account menu"
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="absolute right-0 top-12 z-50 w-72 origin-top-right rounded-sm border border-zinc-200 bg-white/96 p-2 text-zinc-950 shadow-[0_28px_80px_rgba(24,24,27,0.12)] backdrop-blur-2xl"
          >
            <div className="border-b border-zinc-200 p-3">
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-zinc-400">{user.role}</p>
              <p className="mt-2 text-sm font-bold text-zinc-950">{user.name}</p>
              <p className="mt-1 truncate text-xs font-medium text-zinc-500">{user.email}</p>
            </div>
            <div className="py-2">
              {menuItems.map((item, index) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={`${item.href}-${item.label}`}
                    ref={index === 0 ? firstLinkRef : undefined}
                    role="menuitem"
                    href={item.href}
                    className="flex items-center gap-3 rounded-sm px-3 py-2.5 text-sm font-medium text-zinc-600 outline-none transition-colors hover:bg-zinc-100 hover:text-green-950 focus:bg-zinc-100 focus:text-green-950"
                  >
                    <Icon className="size-4" />
                    {item.label}
                  </Link>
                );
              })}
            </div>
            <form action="/api/auth/signout" method="post" className="border-t border-zinc-200 p-2">
              <button
                type="submit"
                role="menuitem"
                className="flex w-full items-center gap-3 rounded-sm px-3 py-2.5 text-left text-sm font-medium text-zinc-600 outline-none transition-colors hover:bg-zinc-100 hover:text-green-950 focus:bg-zinc-100 focus:text-green-950"
              >
                <LogOut className="size-4" />
                Logout
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
