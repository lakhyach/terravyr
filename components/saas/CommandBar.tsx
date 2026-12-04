"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  LayoutDashboard,
  Users,
  Map,
  FileSearch,
  AlertTriangle,
  BarChart3,
  Bell,
  KeyRound,
  CreditCard,
  ShieldCheck,
  Sprout,
  Settings,
  Shield,
  Globe,
  ArrowRight,
  Sparkles,
} from "lucide-react";

type CommandItem = {
  id: string;
  label: string;
  description?: string;
  icon: React.ComponentType<{ className?: string }>;
  href?: string;
  action?: () => void;
  category: string;
  keywords?: string[];
};

const NAV_COMMANDS: CommandItem[] = [
  { id: "dashboard", label: "Go to Dashboard", description: "Command Center", icon: LayoutDashboard, href: "/dashboard", category: "Navigation", keywords: ["home", "overview"] },
  { id: "suppliers", label: "Go to Suppliers", description: "Supplier management", icon: Users, href: "/suppliers", category: "Navigation", keywords: ["vendor", "partner"] },
  { id: "plots", label: "Go to Plots", description: "Production plots", icon: Map, href: "/plots", category: "Navigation", keywords: ["land", "farm", "coordinate"] },
  { id: "plots-map", label: "Open Traceability Map", description: "Geospatial plot view", icon: Globe, href: "/plots/map", category: "Navigation", keywords: ["map", "geo", "gfw"] },
  { id: "evidence", label: "Go to Evidence", description: "Document management", icon: FileSearch, href: "/evidence", category: "Navigation", keywords: ["documents", "upload", "extract"] },
  { id: "intelligence", label: "Go to AI Intelligence", description: "AI extraction ops", icon: Sprout, href: "/intelligence", category: "Navigation", keywords: ["ai", "jobs", "extraction"] },
  { id: "risk", label: "Risk Intelligence", description: "AI risk scores & deadline prediction", icon: AlertTriangle, href: "/risk", category: "Navigation", keywords: ["risk", "score", "prediction", "critical", "deadline"] },
  { id: "reports", label: "Go to Reports", description: "Audit packs & exports", icon: BarChart3, href: "/reports", category: "Navigation", keywords: ["export", "audit", "dds"] },
  { id: "activity", label: "View Activity", description: "Audit log", icon: Bell, href: "/activity", category: "Navigation" },
  { id: "developers", label: "Developer Console", description: "API tokens & webhooks", icon: KeyRound, href: "/developers", category: "Navigation" },
  { id: "billing", label: "Billing", description: "Subscription and usage", icon: CreditCard, href: "/billing", category: "Navigation" },
  { id: "admin", label: "Admin Panel", description: "Workspace administration", icon: ShieldCheck, href: "/admin", category: "Navigation" },
];

const QUICK_ACTIONS: CommandItem[] = [
  { id: "add-supplier", label: "Add supplier", description: "Create a new supplier record", icon: Users, href: "/suppliers", category: "Actions", keywords: ["create", "new", "vendor"] },
  { id: "upload-evidence", label: "Upload evidence document", description: "Upload for AI extraction", icon: FileSearch, href: "/evidence", category: "Actions", keywords: ["upload", "document", "file"] },
  { id: "generate-report", label: "Generate audit pack", description: "Create a DDS-ready report", icon: BarChart3, href: "/reports", category: "Actions", keywords: ["report", "export", "pdf"] },
  { id: "account-security", label: "Account security", description: "MFA, sessions, API keys", icon: Shield, href: "/account/security", category: "Actions", keywords: ["mfa", "password", "token"] },
  { id: "workspace-settings", label: "Workspace settings", description: "Team, branding, integrations", icon: Settings, href: "/settings", category: "Actions" },
  { id: "trust-center", label: "Trust center", description: "Security, GDPR, subprocessors", icon: ShieldCheck, href: "/trust", category: "Actions" },
];

const ALL_COMMANDS = [...NAV_COMMANDS, ...QUICK_ACTIONS];

function matchesQuery(item: CommandItem, query: string): boolean {
  if (!query) return true;
  const q = query.toLowerCase();
  return (
    item.label.toLowerCase().includes(q) ||
    (item.description?.toLowerCase().includes(q) ?? false) ||
    (item.keywords?.some((k) => k.includes(q)) ?? false) ||
    item.category.toLowerCase().includes(q)
  );
}

export function CommandBar() {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  const filteredCommands = ALL_COMMANDS.filter((item) => matchesQuery(item, query));

  const executeCommand = useCallback((item: CommandItem) => {
    setIsOpen(false);
    setQuery("");
    if (item.href) {
      router.push(item.href);
    } else if (item.action) {
      item.action();
    }
  }, [router]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setIsOpen((prev) => !prev);
        setQuery("");
        setSelected(0);
      }
      if (!isOpen) return;

      if (e.key === "Escape") {
        setIsOpen(false);
        setQuery("");
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelected((prev) => Math.min(prev + 1, filteredCommands.length - 1));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelected((prev) => Math.max(prev - 1, 0));
      } else if (e.key === "Enter" && filteredCommands[selected]) {
        executeCommand(filteredCommands[selected]);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, filteredCommands, selected, executeCommand]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  useEffect(() => {
    setSelected(0);
  }, [query]);

  if (!isOpen) return null;

  const categories = Array.from(new Set(filteredCommands.map((c) => c.category)));

  return (
    <div
      className="fixed inset-0 z-100 flex items-start justify-center bg-black/40 pt-24 backdrop-blur-sm"
      onClick={(e) => { if (e.target === e.currentTarget) setIsOpen(false); }}
    >
      <div className="w-full max-w-xl overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-2xl">
        {/* Search input */}
        <div className="flex items-center gap-3 border-b border-zinc-100 px-4 py-3.5">
          <Search className="size-4 shrink-0 text-zinc-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search commands, pages, actions…"
            className="flex-1 bg-transparent text-sm text-zinc-900 placeholder-zinc-400 outline-none"
          />
          <div className="flex items-center gap-1.5">
            <Sparkles className="size-3.5 text-green-700" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Terravyr</span>
          </div>
          <kbd className="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-[10px] text-zinc-400">ESC</kbd>
        </div>

        {/* Results */}
        <div className="max-h-100 overflow-y-auto py-2">
          {filteredCommands.length === 0 && (
            <div className="px-4 py-8 text-center text-sm text-zinc-400">
              No commands match &ldquo;{query}&rdquo;
            </div>
          )}
          {categories.map((category) => (
            <div key={category}>
              <p className="px-4 pb-1 pt-3 text-[10px] font-black uppercase tracking-[0.18em] text-zinc-400">
                {category}
              </p>
              {filteredCommands
                .filter((c) => c.category === category)
                .map((item) => {
                  const globalIndex = filteredCommands.indexOf(item);
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`flex w-full items-center gap-3 px-4 py-2.5 text-left transition ${
                        globalIndex === selected ? "bg-green-50 text-green-900" : "hover:bg-zinc-50 text-zinc-800"
                      }`}
                      onClick={() => executeCommand(item)}
                      onMouseEnter={() => setSelected(globalIndex)}
                    >
                      <Icon className={`size-4 shrink-0 ${globalIndex === selected ? "text-green-700" : "text-zinc-400"}`} />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium">{item.label}</p>
                        {item.description && (
                          <p className="text-xs text-zinc-400 truncate">{item.description}</p>
                        )}
                      </div>
                      {globalIndex === selected && (
                        <ArrowRight className="size-3.5 shrink-0 text-green-700" />
                      )}
                    </button>
                  );
                })}
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-zinc-100 px-4 py-2.5">
          <div className="flex items-center gap-3 text-[10px] text-zinc-400">
            <span><kbd className="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5">↑↓</kbd> Navigate</span>
            <span><kbd className="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5">↵</kbd> Open</span>
          </div>
          <span className="text-[10px] text-zinc-400">⌘K to toggle</span>
        </div>
      </div>
    </div>
  );
}
