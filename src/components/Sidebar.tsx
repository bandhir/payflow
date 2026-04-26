"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  FileText,
  Send,
  PiggyBank,
  Zap,
} from "lucide-react";
import { NetworkSelector } from "./NetworkSelector";

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/dashboard/invoices", label: "Invoices", icon: FileText },
  { href: "/dashboard/send", label: "Send & Receive", icon: Send },
  { href: "/dashboard/vault", label: "Yield Vault", icon: PiggyBank },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="fixed left-0 top-0 h-screen w-64 glass-card rounded-none border-r border-[var(--color-border)] flex flex-col z-50">
      {/* Logo */}
      <div className="p-6 border-b border-[var(--color-border)]">
        <Link href="/dashboard" className="flex items-center gap-3 no-underline">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[var(--color-primary)] to-[var(--color-accent)] flex items-center justify-center">
            <Zap className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[var(--color-text-primary)] leading-tight">
              PayFlow
            </h1>
            <p className="text-xs text-[var(--color-text-secondary)]">
              Stablecoin Payments
            </p>
          </div>
        </Link>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-4 space-y-1">
        {navItems.map((item) => {
          const isActive =
            pathname === item.href ||
            (item.href !== "/dashboard" && pathname?.startsWith(item.href));

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`nav-link ${isActive ? "active" : ""}`}
            >
              <item.icon className="w-5 h-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Network Selector */}
      <div className="p-4 border-t border-[var(--color-border)]">
        <NetworkSelector />
      </div>
    </aside>
  );
}

