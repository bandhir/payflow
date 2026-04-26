"use client";

import {
  Zap,
  ArrowRight,
  Shield,
  Clock,
  DollarSign,
  PiggyBank,
  FileText,
  Send,
  Globe,
  ChevronRight,
} from "lucide-react";
import Link from "next/link";

export default function LandingPage() {
  return (
    <div className="min-h-screen">
      {/* Navigation */}
      <nav className="fixed top-0 w-full z-50 backdrop-blur-xl bg-[rgba(5,10,24,0.8)] border-b border-[var(--color-border)]">
        <div className="max-w-6xl mx-auto flex items-center justify-between px-6 h-16">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-[var(--color-primary)] to-[var(--color-accent)] flex items-center justify-center">
              <Zap className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-lg">PayFlow</span>
          </div>
          <div className="flex items-center gap-4">
            <Link
              href="/dashboard"
              className="btn-primary text-sm py-2 px-4 flex items-center gap-2 no-underline"
            >
              Launch App <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="pt-32 pb-20 px-6">
        <div className="max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 badge badge-primary text-sm py-2 px-4 mb-6">
            <Globe className="w-4 h-4" />
            Built on Solana — Sub-second settlements
          </div>
          <h1 className="text-5xl md:text-6xl font-extrabold leading-tight mb-6">
            Get paid globally.
            <br />
            <span className="gradient-text">Keep more of what you earn.</span>
          </h1>
          <p className="text-xl text-[var(--color-text-secondary)] max-w-2xl mx-auto mb-8">
            PayFlow replaces Wise, PayPal, and your local bank with a single
            app. Receive stablecoin payments, earn yield on idle funds, and
            spend anywhere — all for less than $0.01 per transaction.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href="/dashboard"
              className="btn-primary text-lg py-4 px-8 flex items-center gap-2 no-underline"
            >
              Start Receiving Payments <ArrowRight className="w-5 h-5" />
            </Link>
            <div className="flex items-center gap-2 text-sm text-[var(--color-text-secondary)]">
              <Shield className="w-4 h-4 text-[var(--color-accent)]" />
              Non-custodial · No seed phrases · Email sign-up
            </div>
          </div>

          {/* Stats bar */}
          <div className="grid grid-cols-3 gap-6 mt-16 max-w-xl mx-auto">
            {[
              ["< $0.01", "Per Transaction"],
              ["< 1 sec", "Settlement Time"],
              ["5.2%", "APY on Idle USDC"],
            ].map(([value, label]) => (
              <div key={label}>
                <p className="text-2xl font-bold gradient-text">{value}</p>
                <p className="text-xs text-[var(--color-text-secondary)] mt-1">
                  {label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pain Point */}
      <section className="py-20 px-6 border-t border-[var(--color-border)]">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold mb-4">
              Freelancers lose{" "}
              <span className="text-[var(--color-error)]">6–10%</span> on every
              payment
            </h2>
            <p className="text-[var(--color-text-secondary)] max-w-2xl mx-auto">
              Traditional payment rails charge hidden fees, hold funds for days,
              and force you to juggle multiple apps. PayFlow fixes all of that.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Before */}
            <div className="glass-card p-6 border-[var(--color-error)]/30">
              <h3 className="font-bold text-[var(--color-error)] mb-4">
                ❌ Without PayFlow
              </h3>
              <ul className="space-y-3">
                {[
                  "3–5 days for payment to clear",
                  "2–6% fees on every transfer",
                  "Juggle Deel + Wise + local bank + exchange",
                  "Idle funds earn 0% interest",
                  "Complex crypto wallets and seed phrases",
                ].map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2 text-sm text-[var(--color-text-secondary)]"
                  >
                    <span className="text-[var(--color-error)]">×</span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            {/* After */}
            <div className="glass-card p-6 border-[var(--color-accent)]/30">
              <h3 className="font-bold text-[var(--color-accent)] mb-4">
                ✅ With PayFlow
              </h3>
              <ul className="space-y-3">
                {[
                  "Payments settle in under 1 second",
                  "Less than $0.01 per transaction",
                  "One app: receive → hold → earn → spend",
                  "Earn 5.2% APY on idle USDC automatically",
                  "Sign up with email — no crypto knowledge needed",
                ].map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2 text-sm text-[var(--color-text-secondary)]"
                  >
                    <span className="text-[var(--color-accent)]">✓</span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-20 px-6 border-t border-[var(--color-border)]">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold mb-4">
              Everything you need.{" "}
              <span className="gradient-text">Nothing you don&apos;t.</span>
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                icon: Send,
                title: "Instant Transfers",
                desc: "Send USDC to anyone in under a second. No wallet addresses needed — use email or payment links.",
                color: "#7c3aed",
              },
              {
                icon: FileText,
                title: "Smart Invoices",
                desc: "Create invoices with escrow protection. Get paid when work is approved — no disputes.",
                color: "#f59e0b",
              },
              {
                icon: PiggyBank,
                title: "Yield Vault",
                desc: "Earn 5.2% APY on idle USDC through battle-tested Solana DeFi. Withdraw anytime.",
                color: "#06d6a0",
              },
              {
                icon: Shield,
                title: "Self-Custodial",
                desc: "Your keys, your crypto. Built with account abstraction — no seed phrases to lose.",
                color: "#22c55e",
              },
            ].map((feature) => (
              <div
                key={feature.title}
                className="glass-card glass-card-hover p-6"
              >
                <div
                  className="w-12 h-12 rounded-xl flex items-center justify-center mb-4"
                  style={{ background: `${feature.color}15` }}
                >
                  <feature.icon
                    className="w-6 h-6"
                    style={{ color: feature.color }}
                  />
                </div>
                <h3 className="font-semibold mb-2">{feature.title}</h3>
                <p className="text-sm text-[var(--color-text-secondary)]">
                  {feature.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 px-6 border-t border-[var(--color-border)]">
        <div className="max-w-2xl mx-auto text-center">
          <h2 className="text-3xl font-bold mb-4">
            Ready to keep more of what you earn?
          </h2>
          <p className="text-[var(--color-text-secondary)] mb-8">
            Join thousands of freelancers who are already saving on every
            cross-border payment.
          </p>
          <Link
            href="/dashboard"
            className="btn-primary text-lg py-4 px-8 inline-flex items-center gap-2 no-underline"
          >
            Launch PayFlow <ChevronRight className="w-5 h-5" />
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[var(--color-border)] py-8 px-6">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-[var(--color-primary-light)]" />
            <span className="text-sm font-semibold">PayFlow</span>
          </div>
          <p className="text-xs text-[var(--color-text-secondary)]">
            Built on Solana · Colosseum Hackathon 2026
          </p>
        </div>
      </footer>
    </div>
  );
}
