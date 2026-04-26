"use client";

import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { LAMPORTS_PER_SOL } from "@solana/web3.js";
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";
import {
  ArrowDownLeft,
  ArrowUpRight,
  TrendingUp,
  DollarSign,
  FileText,
  PiggyBank,
  Copy,
  ExternalLink,
  Send,
  LogOut,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { syncTransactions } from "@/lib/sync";
import { fetchHeliusTransactions, formatHeliusTx, type HeliusNetwork } from "@/lib/helius";
import { useNetwork } from "@/providers/NetworkContext";
import { Repeat } from "lucide-react";
import { PriceTicker } from "@/components/PriceTicker";
import { TokenBalances } from "@/components/TokenBalances";

function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  iconColor,
  trend,
}: {
  title: string;
  value: string;
  subtitle: string;
  icon: React.ElementType;
  iconColor: string;
  trend?: string;
}) {
  return (
    <div className="glass-card glass-card-hover p-6">
      <div className="flex items-start justify-between mb-4">
        <div
          className="p-3 rounded-xl"
          style={{ background: `${iconColor}15` }}
        >
          <Icon className="w-5 h-5" style={{ color: iconColor }} />
        </div>
        {trend && (
          <span className="badge badge-success flex items-center gap-1">
            <TrendingUp className="w-3 h-3" /> {trend}
          </span>
        )}
      </div>
      <p className="text-sm text-[var(--color-text-secondary)] mb-1">{title}</p>
      <p className="stat-value gradient-text">{value}</p>
      <p className="text-xs text-[var(--color-text-secondary)] mt-2">
        {subtitle}
      </p>
    </div>
  );
}

const mockTransactions = [
  {
    id: 1,
    type: "received",
    from: "Alice.sol",
    amount: "+250.00",
    token: "USDC",
    time: "2 min ago",
    status: "confirmed",
  },
  {
    id: 2,
    type: "sent",
    to: "Bob.sol",
    amount: "-120.00",
    token: "USDC",
    time: "1 hour ago",
    status: "confirmed",
  },
  {
    id: 3,
    type: "received",
    from: "Client Co.",
    amount: "+1,500.00",
    token: "USDC",
    time: "3 hours ago",
    status: "confirmed",
  },
  {
    id: 4,
    type: "vault",
    from: "Yield Vault",
    amount: "+2.34",
    token: "USDC",
    time: "1 day ago",
    status: "confirmed",
  },
];

export default function DashboardPage() {
  const { publicKey, connected } = useWallet();
  const { connection } = useConnection();
  const [copied, setCopied] = useState(false);
  const [balance, setBalance] = useState<number | null>(null);
  const [session, setSession] = useState<any>(null);
  const [loadingSession, setLoadingSession] = useState(true);
  const router = useRouter();

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoadingSession(false);
      if (!session) {
        router.push("/auth/login");
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (!session) {
        router.push("/auth/login");
      }
    });

    return () => subscription.unsubscribe();
  }, [router]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push("/auth/login");
  };
  
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loadingTxs, setLoadingTxs] = useState(false);
  const lastFetchRef = useRef<number>(0);

  // Network context — drives explorer links & Helius API routing
  const { network, networkId } = useNetwork();

  // Map networkId to Helius network param
  const heliusNetwork: HeliusNetwork | null =
    networkId === "mainnet-beta"
      ? "mainnet"
      : networkId === "devnet"
      ? "devnet"
      : null; // localhost — no Helius, use RPC directly

  const fetchDirectTxs = useCallback(
    async (isManual = false) => {
      if (!publicKey) return;

      const now = Date.now();
      if (!isManual && now - lastFetchRef.current < 10000) return;

      setLoadingTxs(true);
      lastFetchRef.current = now;
      const walletAddr = publicKey.toBase58();

      try {
        // 1. Try Helius Enhanced Transactions API (mainnet + devnet)
        if (heliusNetwork) {
          const heliusTxs = await fetchHeliusTransactions(
            walletAddr,
            heliusNetwork,
            10
          );
          if (heliusTxs && heliusTxs.length > 0) {
            const formatted = heliusTxs.map((tx) =>
              formatHeliusTx(tx, walletAddr)
            );
            setTransactions(formatted);
            setLoadingTxs(false);
            return;
          }
        }

        // 2. Fallback to raw Solana RPC (localhost / empty Helius result)
        const signatures = await connection.getSignaturesForAddress(publicKey, {
          limit: 10,
        });
        if (signatures.length === 0) {
          setTransactions([]);
          setLoadingTxs(false);
          return;
        }

        const sigs = signatures.map((s) => s.signature);

        let parsedTxs: any[] = [];
        try {
          parsedTxs = await connection.getParsedTransactions(sigs, {
            maxSupportedTransactionVersion: 0,
          });
        } catch (rpcErr: any) {
          if (rpcErr.message?.includes("429")) {
            setTransactions(
              signatures.map((s) => ({
                id: s.signature,
                type: "unknown",
                typeLabel: "Transaction",
                description: "",
                amount: "...",
                token: "SOL",
                time: s.blockTime
                  ? new Date(s.blockTime * 1000).toLocaleString()
                  : "Just now",
                status: s.confirmationStatus || "confirmed",
                signature: s.signature,
              }))
            );
            setLoadingTxs(false);
            return;
          }
          throw rpcErr;
        }

        const formatted = parsedTxs
          .map((tx, idx) => {
            if (!tx || !tx.meta) return null;
            const sigInfo = signatures[idx];
            const time = sigInfo.blockTime
              ? new Date(sigInfo.blockTime * 1000).toLocaleString()
              : "Just now";

            let amount = 0;
            let type: string = "unknown";
            const accountIndex =
              tx.transaction.message.accountKeys.findIndex(
                (k: any) => k.pubkey.equals(publicKey)
              );
            if (accountIndex !== -1) {
              const preBalance = tx.meta.preBalances[accountIndex];
              const postBalance = tx.meta.postBalances[accountIndex];
              amount = (postBalance - preBalance) / LAMPORTS_PER_SOL;
              type = amount >= 0 ? "received" : "sent";
            }

            return {
              id: sigInfo.signature,
              type,
              typeLabel: type === "sent" ? "Sent SOL" : type === "received" ? "Received SOL" : "Transaction",
              description: "",
              amount:
                amount > 0 ? `+${amount.toFixed(4)}` : amount.toFixed(4),
              token: "SOL",
              time,
              status: sigInfo.confirmationStatus || "confirmed",
              signature: sigInfo.signature,
            };
          })
          .filter(Boolean);

        setTransactions(formatted);
      } catch (err: any) {
        console.error("Failed to fetch transactions:", err);
      } finally {
        setLoadingTxs(false);
      }
    },
    [publicKey, connection, heliusNetwork]
  );

  useEffect(() => {
    if (publicKey && session?.user) {
      // Fetch balance (lightweight)
      connection
        .getBalance(publicKey)
        .then((lamports) => {
          setBalance(lamports / LAMPORTS_PER_SOL);
        })
        .catch(() => {
          /* balance fetch failed — silent */
        });

      // Link wallet to profile
      supabase
        .from("profiles")
        .upsert(
          {
            id: session.user.id,
            wallet_address: publicKey.toBase58(),
          },
          { onConflict: "id" }
        )
        .then(({ error }) => {
          if (error) console.warn("Profile sync error", error);
        });

      // Fetch recent transactions
      fetchDirectTxs();
    } else {
      setBalance(null);
      setTransactions([]);
    }
  }, [publicKey, connection, session, fetchDirectTxs]);

  if (loadingSession) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-[var(--color-primary)]" />
      </div>
    );
  }

  if (!connected || !publicKey) {
    return (
      <div className="space-y-6 animate-fade-in">
        {/* Live prices — always visible */}
        <PriceTicker />

        <div className="flex flex-col items-center justify-center min-h-[40vh] text-center p-6">
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-[var(--color-primary)] to-[var(--color-accent)] flex items-center justify-center mb-6 animate-pulse-glow mx-auto">
            <DollarSign className="w-10 h-10 text-white" />
          </div>
          <h2 className="text-2xl font-bold mb-2">Welcome to PayFlow, {session?.user?.email}</h2>
          <p className="text-[var(--color-text-secondary)] mb-6 max-w-md mx-auto">
            Your account is active. Now connect your Phantom wallet to view your SOL balance and start sending transactions.
          </p>
          <div className="flex flex-col gap-4 w-full max-w-xs mx-auto">
            <button
              onClick={handleLogout}
              className="btn-secondary flex items-center justify-center gap-2"
            >
              <LogOut className="w-4 h-4" /> Logout from PayFlow
            </button>
          </div>
        </div>
      </div>
    );
  }

  const shortAddress = `${publicKey.toBase58().slice(0, 4)}...${publicKey.toBase58().slice(-4)}`;

  const copyAddress = () => {
    navigator.clipboard.writeText(publicKey.toBase58());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Greeting */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">
            Welcome back 👋
          </h2>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-sm text-[var(--color-text-secondary)]">
              {shortAddress}
            </span>
            <button
              onClick={copyAddress}
              className="p-1 rounded hover:bg-[var(--color-surface-lighter)] transition-colors"
              title="Copy address"
            >
              <Copy className="w-3.5 h-3.5 text-[var(--color-text-secondary)]" />
            </button>
            {copied && (
              <span className="text-xs text-[var(--color-accent)]">Copied!</span>
            )}
          </div>
        </div>
        <div className="badge badge-success text-sm py-1.5 px-3">
          ● Connected
        </div>
      </div>

      {/* Live Price Ticker */}
      <PriceTicker />

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Balance"
          value={balance !== null ? `${balance.toFixed(4)} SOL` : "Loading..."}
          subtitle={`Available on ${network.label}`}
          icon={DollarSign}
          iconColor="#06d6a0"
        />
        <StatCard
          title="Total Received"
          value="$0.00"
          subtitle="Lifetime earnings"
          icon={ArrowDownLeft}
          iconColor="#7c3aed"
        />
        <StatCard
          title="Active Invoices"
          value="0"
          subtitle="$0.00 pending"
          icon={FileText}
          iconColor="#f59e0b"
        />
        <StatCard
          title="Vault Yield"
          value="$0.00"
          subtitle="5.2% APY"
          icon={PiggyBank}
          iconColor="#06d6a0"
        />
      </div>

      {/* Activity + Token Balances — 2-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

      {/* Recent Transactions — spans 2 cols */}
      <div className="lg:col-span-2 glass-card p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <h3 className="text-lg font-semibold">Recent Activity</h3>
            <button 
              onClick={() => fetchDirectTxs(true)}
              className="p-1.5 rounded-lg hover:bg-[var(--color-surface-lighter)] transition-all active:rotate-180 duration-500"
              title="Refresh from blockchain"
            >
              <RefreshCw className={`w-4 h-4 text-[var(--color-text-secondary)] ${loadingTxs ? 'animate-spin' : ''}`} />
            </button>
          </div>
          <a href={`https://explorer.solana.com/address/${publicKey.toBase58()}${network.explorerSuffix}`} target="_blank" rel="noreferrer" className="text-sm text-[var(--color-primary-light)] hover:text-[var(--color-primary)] transition-colors font-medium">
            View on Explorer →
          </a>
        </div>
        
        {loadingTxs ? (
          <div className="text-center py-8 text-[var(--color-text-secondary)] animate-pulse">
            <p>Loading recent transactions...</p>
          </div>
        ) : transactions.length > 0 ? (
          <div className="space-y-3">
            {transactions.map((tx) => (
              <a
                href={`https://explorer.solana.com/tx/${tx.signature}${network.explorerSuffix}`}
                target="_blank"
                rel="noreferrer"
                key={tx.id}
                className="flex items-center justify-between p-4 rounded-xl bg-[var(--color-surface-light)] hover:bg-[var(--color-surface-lighter)] transition-colors no-underline"
              >
                <div className="flex items-center gap-4">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                      tx.type === "received"
                        ? "bg-[rgba(6,214,160,0.15)]"
                        : tx.type === "swap"
                        ? "bg-[rgba(124,58,237,0.15)]"
                        : "bg-[rgba(239,68,68,0.15)]"
                    }`}
                  >
                    {tx.type === "received" ? (
                      <ArrowDownLeft
                        className="w-5 h-5"
                        style={{ color: "#06d6a0" }}
                      />
                    ) : tx.type === "swap" ? (
                      <Repeat
                        className="w-5 h-5"
                        style={{ color: "#7c3aed" }}
                      />
                    ) : (
                      <ArrowUpRight
                        className="w-5 h-5"
                        style={{ color: "#ef4444" }}
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-sm text-[var(--color-text-primary)]">
                      {tx.typeLabel || (tx.type === "sent" ? "Sent" : tx.type === "received" ? "Received" : "Transaction")}
                    </p>
                    {tx.description && (
                      <p className="text-xs text-[var(--color-text-secondary)] truncate max-w-[280px]">
                        {tx.description}
                      </p>
                    )}
                    <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">
                      {tx.time}
                    </p>
                  </div>
                </div>
                <div className="text-right flex-shrink-0 ml-4">
                  <p
                    className={`font-semibold text-sm ${
                      tx.type === "received"
                        ? "text-[var(--color-success)]"
                        : tx.type === "swap"
                        ? "text-[var(--color-primary-light)]"
                        : "text-[var(--color-error)]"
                    }`}
                  >
                    {tx.amount} {tx.token}
                  </p>
                  <p className="text-xs text-[var(--color-text-secondary)] capitalize">
                    {tx.status}{tx.source ? ` · ${tx.source}` : ""}
                  </p>
                </div>
              </a>
            ))}
          </div>
        ) : (
          <div className="text-center py-8 text-[var(--color-text-secondary)]">
            <p>No recent activity found for this wallet.</p>
          </div>
        )}
      </div>

      {/* Token Balances — right column */}
      <div className="lg:col-span-1">
        <TokenBalances />
      </div>

      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <a
          href="/dashboard/send"
          className="glass-card glass-card-hover p-6 flex items-center gap-4 no-underline"
        >
          <div className="p-3 rounded-xl bg-[rgba(124,58,237,0.15)]">
            <Send className="w-5 h-5 text-[var(--color-primary-light)]" />
          </div>
          <div>
            <p className="font-semibold text-[var(--color-text-primary)]">
              Send USDC
            </p>
            <p className="text-xs text-[var(--color-text-secondary)]">
              Transfer to anyone instantly
            </p>
          </div>
          <ExternalLink className="ml-auto w-4 h-4 text-[var(--color-text-secondary)]" />
        </a>
        <a
          href="/dashboard/invoices"
          className="glass-card glass-card-hover p-6 flex items-center gap-4 no-underline"
        >
          <div className="p-3 rounded-xl bg-[rgba(245,158,11,0.15)]">
            <FileText className="w-5 h-5 text-[var(--color-warning)]" />
          </div>
          <div>
            <p className="font-semibold text-[var(--color-text-primary)]">
              Create Invoice
            </p>
            <p className="text-xs text-[var(--color-text-secondary)]">
              Bill your clients in USDC
            </p>
          </div>
          <ExternalLink className="ml-auto w-4 h-4 text-[var(--color-text-secondary)]" />
        </a>
        <a
          href="/dashboard/vault"
          className="glass-card glass-card-hover p-6 flex items-center gap-4 no-underline"
        >
          <div className="p-3 rounded-xl bg-[rgba(6,214,160,0.15)]">
            <PiggyBank className="w-5 h-5 text-[var(--color-accent)]" />
          </div>
          <div>
            <p className="font-semibold text-[var(--color-text-primary)]">
              Earn Yield
            </p>
            <p className="text-xs text-[var(--color-text-secondary)]">
              5.2% APY on idle USDC
            </p>
          </div>
          <ExternalLink className="ml-auto w-4 h-4 text-[var(--color-text-secondary)]" />
        </a>
      </div>
    </div>
  );
}
