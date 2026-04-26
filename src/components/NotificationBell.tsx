"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useWallet, useConnection } from "@solana/wallet-adapter-react";
import { LAMPORTS_PER_SOL } from "@solana/web3.js";
import {
  Bell,
  ArrowDownLeft,
  ArrowUpRight,
  FileText,
  CheckCircle2,
  Trash2,
  X,
} from "lucide-react";

// ── Types ────────────────────────────────────────────────────────────

export interface Notification {
  id: string;
  type: "tx_received" | "tx_sent" | "invoice_paid" | "invoice_created" | "wallet_connected";
  title: string;
  description: string;
  time: string; // ISO timestamp
  read: boolean;
  /** Optional link to Solana Explorer */
  txSignature?: string;
}

const STORAGE_KEY = "payflow-notifications";
const MAX_NOTIFICATIONS = 30;

// ── Helpers ──────────────────────────────────────────────────────────

function loadNotifications(): Notification[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveNotifications(notifs: Notification[]) {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(notifs.slice(0, MAX_NOTIFICATIONS))
    );
  } catch {}
}

function timeAgo(isoDate: string): string {
  const diff = Date.now() - new Date(isoDate).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

// ── Component ────────────────────────────────────────────────────────

export function NotificationBell() {
  const { publicKey, connected } = useWallet();
  const { connection } = useConnection();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const lastCheckRef = useRef<string | null>(null);
  const hasScannedRef = useRef(false);

  // Load on mount
  useEffect(() => {
    setNotifications(loadNotifications());
  }, []);

  // Sync: listen for localStorage changes from other tabs or same-tab dispatches
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        setNotifications(loadNotifications());
      }
    };
    window.addEventListener("storage", handleStorage);

    // Also re-read when tab gets focus
    const handleFocus = () => setNotifications(loadNotifications());
    window.addEventListener("focus", handleFocus);

    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("focus", handleFocus);
    };
  }, []);

  // Close on outside click
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  // Add a notification (deduplicates by id)
  const addNotification = useCallback(
    (notif: Notification) => {
      setNotifications((prev) => {
        if (prev.find((n) => n.id === notif.id)) return prev;
        const updated = [notif, ...prev].slice(0, MAX_NOTIFICATIONS);
        saveNotifications(updated);
        return updated;
      });
    },
    []
  );

  // Scan for recent transactions and convert to notifications
  const scanTransactions = useCallback(async () => {
    if (!publicKey || !connected) return;

    try {
      const signatures = await connection.getSignaturesForAddress(publicKey, {
        limit: 5,
      });

      if (signatures.length === 0) return;

      // Only process new transactions (after last known)
      const newSigs = lastCheckRef.current
        ? signatures.filter((s) => s.signature !== lastCheckRef.current)
        : signatures.slice(0, 3); // First load: only latest 3

      if (newSigs.length === 0) return;

      lastCheckRef.current = signatures[0].signature;

      const parsedTxs = await connection.getParsedTransactions(
        newSigs.map((s) => s.signature),
        { maxSupportedTransactionVersion: 0 }
      );

      for (let i = 0; i < parsedTxs.length; i++) {
        const tx = parsedTxs[i];
        const sigInfo = newSigs[i];
        if (!tx || !tx.meta) continue;

        const accountKeys = tx.transaction.message.accountKeys;
        const myIndex = accountKeys.findIndex((k: any) =>
          k.pubkey.equals(publicKey)
        );
        if (myIndex === -1) continue;

        const preBalance = tx.meta.preBalances[myIndex];
        const postBalance = tx.meta.postBalances[myIndex];
        const diff = (postBalance - preBalance) / LAMPORTS_PER_SOL;

        const isReceived = diff > 0;
        const amount = Math.abs(diff).toFixed(4);
        const time = sigInfo.blockTime
          ? new Date(sigInfo.blockTime * 1000).toISOString()
          : new Date().toISOString();

        addNotification({
          id: `tx-${sigInfo.signature}`,
          type: isReceived ? "tx_received" : "tx_sent",
          title: isReceived ? "SOL Received" : "SOL Sent",
          description: `${isReceived ? "+" : "-"}${amount} SOL`,
          time,
          read: false,
          txSignature: sigInfo.signature,
        });
      }
    } catch (err) {
      // Silently fail — network issues shouldn't break the UI
    }
  }, [publicKey, connected, connection, addNotification]);

  // Scan for invoice changes
  const scanInvoices = useCallback(() => {
    try {
      const stored = localStorage.getItem("payflow-invoices");
      if (!stored) return;

      const invoices = JSON.parse(stored);
      for (const inv of invoices) {
        if (inv.status === "released" && inv.paidAt) {
          addNotification({
            id: `inv-paid-${inv.id}`,
            type: "invoice_paid",
            title: "Invoice Paid",
            description: `${inv.client} paid ${inv.amount} SOL`,
            time: inv.paidAt,
            read: false,
            txSignature: inv.txSignature,
          });
        }
      }
    } catch {}
  }, [addNotification]);

  // Trigger scans
  useEffect(() => {
    if (!connected || !publicKey || hasScannedRef.current) return;
    hasScannedRef.current = true;

    // Add wallet connected notification
    addNotification({
      id: `wallet-${publicKey.toBase58()}-${Date.now()}`,
      type: "wallet_connected",
      title: "Wallet Connected",
      description: `${publicKey.toBase58().slice(0, 6)}...${publicKey.toBase58().slice(-4)}`,
      time: new Date().toISOString(),
      read: false,
    });

    // Scan transactions and invoices
    scanTransactions();
    scanInvoices();

    // Refresh every 30 seconds
    const interval = setInterval(() => {
      scanTransactions();
      scanInvoices();
    }, 30_000);

    return () => clearInterval(interval);
  }, [connected, publicKey, scanTransactions, scanInvoices, addNotification]);

  // Reset scan flag on disconnect
  useEffect(() => {
    if (!connected) {
      hasScannedRef.current = false;
    }
  }, [connected]);

  // ── Handlers ─────────────────────────────────────────────────────

  const unreadCount = notifications.filter((n) => !n.read).length;

  const markAllRead = () => {
    const updated = notifications.map((n) => ({ ...n, read: true }));
    setNotifications(updated);
    saveNotifications(updated);
  };

  const clearAll = () => {
    setNotifications([]);
    saveNotifications([]);
  };

  const removeNotification = (id: string) => {
    const updated = notifications.filter((n) => n.id !== id);
    setNotifications(updated);
    saveNotifications(updated);
  };

  const iconForType = (type: Notification["type"]) => {
    switch (type) {
      case "tx_received":
        return <ArrowDownLeft className="w-4 h-4 text-[#06d6a0]" />;
      case "tx_sent":
        return <ArrowUpRight className="w-4 h-4 text-[#ef4444]" />;
      case "invoice_paid":
        return <CheckCircle2 className="w-4 h-4 text-[#22c55e]" />;
      case "invoice_created":
        return <FileText className="w-4 h-4 text-[#f59e0b]" />;
      case "wallet_connected":
        return <CheckCircle2 className="w-4 h-4 text-[#7c3aed]" />;
    }
  };

  const bgForType = (type: Notification["type"]) => {
    switch (type) {
      case "tx_received":
        return "rgba(6, 214, 160, 0.12)";
      case "tx_sent":
        return "rgba(239, 68, 68, 0.12)";
      case "invoice_paid":
        return "rgba(34, 197, 94, 0.12)";
      case "invoice_created":
        return "rgba(245, 158, 11, 0.12)";
      case "wallet_connected":
        return "rgba(124, 58, 237, 0.12)";
    }
  };

  // ── Render ────────────────────────────────────────────────────────

  return (
    <div className="relative" ref={panelRef}>
      <button
        onClick={() => setOpen(!open)}
        className="relative p-2 rounded-lg hover:bg-[var(--color-surface-lighter)] transition-colors"
      >
        <Bell className="w-5 h-5 text-[var(--color-text-secondary)]" />
        {unreadCount > 0 && (
          <span className="absolute top-0.5 right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-white text-[9px] font-bold flex items-center justify-center leading-none pointer-events-none">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown panel */}
      {open && (
        <div className="absolute top-[calc(100%+0.5rem)] right-0 w-[340px] max-h-[440px] bg-[#0f1729] border border-[var(--color-border)] rounded-xl shadow-2xl z-[100] flex flex-col overflow-hidden text-left">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--color-border)] shrink-0 bg-[#151e32]">
            <h4 className="text-sm font-semibold text-white">Notifications</h4>
            <div className="flex items-center gap-3">
              {unreadCount > 0 && (
                <button
                  onClick={markAllRead}
                  className="text-[11px] text-[var(--color-primary-light)] hover:underline"
                >
                  Mark all read
                </button>
              )}
              {notifications.length > 0 && (
                <button
                  onClick={clearAll}
                  className="p-1 rounded hover:bg-[var(--color-surface-lighter)]"
                  title="Clear all"
                >
                  <Trash2 className="w-3.5 h-3.5 text-[var(--color-text-secondary)] hover:text-red-400" />
                </button>
              )}
            </div>
          </div>

          {/* Notification list */}
          <div className="overflow-y-auto flex-1 max-h-[380px] bg-[#0f1729]">
            {notifications.length === 0 ? (
              <div className="text-center py-10 text-[var(--color-text-secondary)]">
                <Bell className="w-8 h-8 mx-auto mb-3 opacity-20" />
                <p className="text-sm">No notifications yet</p>
              </div>
            ) : (
              <div className="divide-y divide-[var(--color-border)]">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`flex items-start gap-3 px-4 py-3 transition-colors hover:bg-[var(--color-surface-light)] relative group ${
                      !n.read ? "bg-[rgba(124,58,237,0.08)] border-l-2 border-[var(--color-primary)]" : "border-l-2 border-transparent"
                    }`}
                  >
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
                      style={{ background: bgForType(n.type) }}
                    >
                      {iconForType(n.type)}
                    </div>
                    <div className="flex-1 min-w-0 pr-6">
                      <p className="text-[13px] font-semibold text-[var(--color-text-primary)] leading-tight">
                        {n.title}
                      </p>
                      <p className="text-xs text-[var(--color-text-secondary)] mt-0.5 truncate">
                        {n.description}
                      </p>
                      <p className="text-[10px] text-[var(--color-text-secondary)] opacity-60 mt-1">
                        {timeAgo(n.time)}
                      </p>
                    </div>
                    <button
                      onClick={() => removeNotification(n.id)}
                      className="absolute top-3 right-3 p-1 rounded hover:bg-[var(--color-surface-lighter)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
