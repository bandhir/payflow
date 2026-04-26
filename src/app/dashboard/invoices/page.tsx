"use client";

import { useWallet, useConnection } from "@solana/wallet-adapter-react";
import { useEffect, useState, useCallback } from "react";
import { LAMPORTS_PER_SOL } from "@solana/web3.js";
import { useNetwork } from "@/providers/NetworkContext";
import { supabase } from "@/lib/supabase";
import { invoicesDb, type DBInvoice } from "@/lib/invoicesDb";
import {
  FileText,
  Plus,
  Clock,
  CheckCircle2,
  XCircle,
  Lock,
  Loader2,
  X,
  Trash2,
  Search,
  ChevronDown,
  ExternalLink,
  Link2,
} from "lucide-react";

// ── Helpers ──────────────────────────────────────────────────────────

/**
 * Build a shareable payment URL that encodes all invoice details.
 */
function buildPayLink(inv: DBInvoice, origin: string): string {
  const params = new URLSearchParams({
    to: inv.payment_address,
    amount: inv.amount.toString(),
    memo: inv.memo,
    id: inv.invoice_id,
    client: inv.client_name,
  });
  return `${origin}/pay?${params.toString()}`;
}

// ── Status config ────────────────────────────────────────────────────

const statusConfig = {
  pending: {
    label: "Pending",
    badge: "badge-warning",
    icon: Clock,
    color: "#f59e0b",
  },
  escrowed: {
    label: "In Escrow",
    badge: "badge-primary",
    icon: Lock,
    color: "#7c3aed",
  },
  released: {
    label: "Paid",
    badge: "badge-success",
    icon: CheckCircle2,
    color: "#22c55e",
  },
  cancelled: {
    label: "Cancelled",
    badge: "badge-error",
    icon: XCircle,
    color: "#ef4444",
  },
} as const;

type InvoiceStatus = keyof typeof statusConfig;

// ── Component ────────────────────────────────────────────────────────

export default function InvoicesPage() {
  const { connected, publicKey } = useWallet();
  const { connection } = useConnection();
  const { network } = useNetwork();
  
  const [invoices, setInvoices] = useState<DBInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [userEmail, setUserEmail] = useState<string | undefined>();
  
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [statusMenuId, setStatusMenuId] = useState<string | null>(null);

  // Form state
  const [clientName, setClientName] = useState("");
  const [clientAddress, setClientAddress] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [invoiceAmount, setInvoiceAmount] = useState("");
  const [memo, setMemo] = useState("");
  const [dueDate, setDueDate] = useState("");

  // ── Fetch Invoices ─────────────────────────────────────────────
  const fetchInvoices = useCallback(async () => {
    // Get user email from Supabase Auth
    const { data: { user } } = await supabase.auth.getUser();
    const email = user?.email;
    setUserEmail(email);

    const walletAddress = publicKey?.toBase58();
    
    // Fetch invoices assigned to this email OR wallet address
    const data = await invoicesDb.getInvoicesForUser(email, walletAddress);
    setInvoices(data);
    setLoading(false);
  }, [publicKey]);

  // Initial load
  useEffect(() => {
    fetchInvoices();
  }, [fetchInvoices]);

  // Poll for updates every 10 seconds
  useEffect(() => {
    const interval = setInterval(fetchInvoices, 10000);
    return () => clearInterval(interval);
  }, [fetchInvoices]);

  // ── Create handler ─────────────────────────────────────────────
  const handleCreate = async () => {
    if (!clientName || !clientAddress || !invoiceAmount || !publicKey) return;

    setCreating(true);

    const newInvoice: DBInvoice = {
      invoice_id: `INV-${Date.now()}`,
      creator_email: userEmail || null,
      payment_address: publicKey.toBase58(),
      client_name: clientName.trim(),
      client_address: clientAddress.trim(),
      client_email: clientEmail.trim() || null,
      amount: parseFloat(invoiceAmount),
      memo: memo.trim(),
      due_date: dueDate || new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0],
      status: "pending",
    };

    try {
      const created = await invoicesDb.createInvoice(newInvoice);
      setInvoices([created, ...invoices]);
      
      // Push local notification for immediate UI feedback
      try {
        const notifKey = "payflow-notifications";
        const existing = JSON.parse(localStorage.getItem(notifKey) || "[]");
        localStorage.setItem(
          notifKey,
          JSON.stringify([
            {
              id: `inv-created-${newInvoice.invoice_id}`,
              type: "invoice_created",
              title: "Invoice Created",
              description: `${newInvoice.client_name} — ${newInvoice.amount} SOL`,
              time: new Date().toISOString(),
              read: false,
            },
            ...existing,
          ].slice(0, 30))
        );
      } catch {}

      setShowCreate(false);
      setClientName("");
      setClientAddress("");
      setClientEmail("");
      setInvoiceAmount("");
      setMemo("");
      setDueDate("");
    } catch (err) {
      console.error("Failed to create invoice:", err);
      alert("Failed to save invoice to database.");
    } finally {
      setCreating(false);
    }
  };

  // ── Manual status update ───────────────────────────────────────
  const updateStatus = async (invoiceId: string, newStatus: InvoiceStatus) => {
    try {
      const paymentDetails = newStatus === "released" 
        ? { paid_at: new Date().toISOString(), tx_signature: "Manual Update" }
        : undefined;

      await invoicesDb.updateStatus(invoiceId, newStatus, paymentDetails);
      
      // Optimistic UI update
      setInvoices(invoices.map((inv) => 
        inv.invoice_id === invoiceId 
          ? { ...inv, status: newStatus, ...(paymentDetails || {}) } 
          : inv
      ));
    } catch (err) {
      console.error("Failed to update status:", err);
    }
    setStatusMenuId(null);
  };

  // ── On-chain payment verification ─────────────────────────────
  const verifyPayment = useCallback(
    async (inv: DBInvoice) => {
      if (!publicKey) return;
      setVerifyingId(inv.invoice_id);

      try {
        const signatures = await connection.getSignaturesForAddress(publicKey, { limit: 20 });
        if (signatures.length === 0) {
          alert("No recent transactions found. Payment not detected yet.");
          setVerifyingId(null);
          return;
        }

        const sigs = signatures.map((s) => s.signature);
        const parsedTxs = await connection.getParsedTransactions(sigs, { maxSupportedTransactionVersion: 0 });

        const targetLamports = Math.round(inv.amount * LAMPORTS_PER_SOL);
        const tolerance = 5000;

        for (let i = 0; i < parsedTxs.length; i++) {
          const tx = parsedTxs[i];
          if (!tx || !tx.meta) continue;

          const accountKeys = tx.transaction.message.accountKeys;
          const myIndex = accountKeys.findIndex((k: any) => k.pubkey.equals(publicKey));
          if (myIndex === -1) continue;

          const preBalance = tx.meta.preBalances[myIndex];
          const postBalance = tx.meta.postBalances[myIndex];
          const received = postBalance - preBalance;

          if (received > 0 && Math.abs(received - targetLamports) <= tolerance) {
            // Found matching payment! Update database.
            await invoicesDb.updateStatus(inv.invoice_id, "released", {
              tx_signature: signatures[i].signature,
              paid_at: signatures[i].blockTime
                ? new Date(signatures[i].blockTime! * 1000).toISOString()
                : new Date().toISOString(),
            });
            await fetchInvoices(); // Reload from DB
            setVerifyingId(null);
            return;
          }
        }
        alert("No matching payment found in recent transactions. The client may not have paid yet.");
      } catch (err: any) {
        console.error("Verification failed:", err);
        alert("Verification failed: " + (err.message || "Unknown error"));
      }
      setVerifyingId(null);
    },
    [publicKey, connection, fetchInvoices]
  );

  // ── Delete handler ─────────────────────────────────────────────
  const deleteInvoice = async (invoiceId: string) => {
    try {
      await invoicesDb.deleteInvoice(invoiceId);
      setInvoices(invoices.filter((inv) => inv.invoice_id !== invoiceId));
    } catch (err) {
      console.error("Delete failed:", err);
    }
  };

  // ── Copy pay link ──────────────────────────────────────────────
  const copyPayLink = (inv: DBInvoice) => {
    const link = buildPayLink(inv, window.location.origin);
    navigator.clipboard.writeText(link);
    setCopiedId(inv.invoice_id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // ── Not connected ──────────────────────────────────────────────
  if (!connected) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] animate-fade-in">
        <h2 className="text-2xl font-bold mb-2">Invoices</h2>
        <p className="text-[var(--color-text-secondary)] text-center max-w-md">
          Please connect your wallet to manage invoices and view your pending payments.
        </p>
      </div>
    );
  }

  // ── Computed stats ─────────────────────────────────────────────
  const pendingCount = invoices.filter((i) => i.status === "pending" || i.status === "escrowed").length;
  const totalPending = invoices
    .filter((i) => i.status === "pending" || i.status === "escrowed")
    .reduce((sum, i) => sum + (parseFloat(String(i.amount)) || 0), 0);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Invoices</h2>
          <p className="text-sm text-[var(--color-text-secondary)] mt-1">
            {pendingCount > 0
              ? `${totalPending.toFixed(2)} SOL pending across ${pendingCount} invoice${pendingCount > 1 ? "s" : ""}`
              : `${invoices.length} invoice${invoices.length !== 1 ? "s" : ""} total`}
          </p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="btn-primary flex items-center gap-2"
        >
          <Plus className="w-4 h-4" /> New Invoice
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {(
          [
            ["pending", "Pending"],
            ["escrowed", "In Escrow"],
            ["released", "Paid"],
            ["cancelled", "Cancelled"],
          ] as const
        ).map(([status, label]) => {
          const cfg = statusConfig[status];
          const count = invoices.filter((i) => i.status === status).length;
          const total = invoices
            .filter((i) => i.status === status)
            .reduce((s, i) => s + (parseFloat(String(i.amount)) || 0), 0);
          return (
            <div key={status} className="glass-card p-4">
              <p className="text-sm text-[var(--color-text-secondary)]">{label}</p>
              <p className="text-xl font-bold mt-1" style={{ color: cfg.color }}>{count}</p>
              <p className="text-xs text-[var(--color-text-secondary)] mt-1">{total.toFixed(2)} SOL</p>
            </div>
          );
        })}
      </div>

      {/* Invoice List */}
      <div className="glass-card overflow-hidden">
        <div className="p-4 border-b border-[var(--color-border)]">
          <h3 className="font-semibold">All Invoices</h3>
        </div>

        {loading ? (
          <div className="text-center py-12">
            <Loader2 className="w-8 h-8 animate-spin mx-auto text-[var(--color-primary)]" />
          </div>
        ) : invoices.length === 0 ? (
          <div className="text-center py-12 text-[var(--color-text-secondary)]">
            <FileText className="w-10 h-10 mx-auto mb-3 opacity-40" />
            <p className="font-medium">No invoices found</p>
            <p className="text-sm mt-1">Create an invoice or ask your clients to send one to your email.</p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--color-border)]">
            {invoices.map((inv) => {
              const cfg = statusConfig[inv.status];
              const StatusIcon = cfg.icon;
              const isVerifying = verifyingId === inv.invoice_id;
              
              // If the user didn't create this invoice, hide the edit actions
              const isRecipient = userEmail === inv.client_email || publicKey?.toBase58() === inv.client_address;
              const isCreator = userEmail === inv.creator_email || publicKey?.toBase58() === inv.payment_address;

              return (
                <div
                  key={inv.invoice_id}
                  className="p-4 flex flex-col md:flex-row items-start md:items-center gap-4 hover:bg-[var(--color-surface-light)] transition-colors"
                >
                  {/* Status icon */}
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                    style={{ background: `${cfg.color}20` }}
                  >
                    <StatusIcon className="w-5 h-5" style={{ color: cfg.color }} />
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0 w-full">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-semibold text-sm text-[var(--color-text-primary)] truncate">
                        {isRecipient && !isCreator ? "Invoice from: " : ""}{inv.client_name}
                      </p>

                      {/* Status badge / dropdown */}
                      <div className="relative">
                        <button
                          onClick={() => {
                            if (isCreator) setStatusMenuId(statusMenuId === inv.invoice_id ? null : inv.invoice_id);
                          }}
                          className={`${cfg.badge} text-xs flex items-center gap-1 ${isCreator ? 'cursor-pointer hover:opacity-80' : 'cursor-default'}`}
                        >
                          {cfg.label}
                          {isCreator && <ChevronDown className="w-3 h-3" />}
                        </button>

                        {statusMenuId === inv.invoice_id && (
                          <div className="absolute top-full left-0 mt-1 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-lg shadow-xl z-50 min-w-[140px] py-1">
                            {(Object.entries(statusConfig) as [InvoiceStatus, (typeof statusConfig)[InvoiceStatus]][]).map(([key, val]) => (
                              <button
                                key={key}
                                onClick={() => updateStatus(inv.invoice_id, key)}
                                className={`w-full text-left px-3 py-1.5 text-xs hover:bg-[var(--color-surface-lighter)] flex items-center gap-2 ${inv.status === key ? "font-bold" : ""}`}
                              >
                                <span className="w-2 h-2 rounded-full" style={{ background: val.color }} />
                                {val.label}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                    <p className="text-xs text-[var(--color-text-secondary)] truncate mt-0.5">
                      {inv.memo || "No description"}
                    </p>
                    <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">
                      Due {new Date(inv.due_date).toLocaleDateString()} · Created {new Date(inv.created_at!).toLocaleDateString()}
                      {inv.paid_at && ` · Paid ${new Date(inv.paid_at).toLocaleDateString()}`}
                    </p>
                  </div>

                  {/* Amount */}
                  <div className="text-left md:text-right flex-shrink-0 w-full md:w-auto">
                    <p className="font-bold text-base text-[var(--color-text-primary)]">
                      {inv.amount} SOL
                    </p>
                    {inv.tx_signature && inv.tx_signature !== "Manual Update" && (
                      <a
                        href={`https://explorer.solana.com/tx/${inv.tx_signature}${network.explorerSuffix}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[10px] text-[var(--color-primary-light)] hover:underline flex items-center gap-0.5 justify-start md:justify-end no-underline"
                      >
                        <ExternalLink className="w-2.5 h-2.5" /> View tx
                      </a>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1 flex-shrink-0 w-full md:w-auto justify-end">
                    {/* If recipient but unpaid, show "Pay Now" button */}
                    {isRecipient && !isCreator && inv.status !== "released" && (
                       <a href={buildPayLink(inv, window.location.origin)} className="btn-primary text-xs py-1.5 px-3">
                         Pay Now
                       </a>
                    )}

                    {isCreator && (
                      <>
                        {/* Verify on-chain */}
                        {(inv.status === "pending" || inv.status === "escrowed") && (
                          <button
                            onClick={() => verifyPayment(inv)}
                            disabled={isVerifying}
                            className="p-2 rounded-lg hover:bg-[rgba(34,197,94,0.12)] transition-colors"
                            title="Verify payment on-chain"
                          >
                            {isVerifying ? (
                              <Loader2 className="w-4 h-4 animate-spin text-[var(--color-accent)]" />
                            ) : (
                              <Search className="w-4 h-4 text-[var(--color-accent)]" />
                            )}
                          </button>
                        )}
                        {/* Copy payment link */}
                        <button
                          onClick={() => copyPayLink(inv)}
                          className="p-2 rounded-lg hover:bg-[var(--color-surface-lighter)] transition-colors"
                          title="Copy payment link"
                        >
                          {copiedId === inv.invoice_id ? (
                            <span className="text-xs text-[var(--color-accent)] font-medium">Copied!</span>
                          ) : (
                            <Link2 className="w-4 h-4 text-[var(--color-text-secondary)]" />
                          )}
                        </button>
                        {/* Delete */}
                        <button
                          onClick={() => deleteInvoice(inv.invoice_id)}
                          className="p-2 rounded-lg hover:bg-[rgba(239,68,68,0.15)] transition-colors"
                          title="Delete invoice"
                        >
                          <Trash2 className="w-4 h-4 text-[var(--color-text-secondary)] hover:text-[var(--color-error)]" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create Invoice Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 backdrop-blur-sm py-8">
          <div className="glass-card w-full max-w-md p-6 space-y-5 animate-fade-in mx-4 my-auto max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">Create Invoice</h3>
              <button
                onClick={() => setShowCreate(false)}
                className="p-1 rounded-lg hover:bg-[var(--color-surface-lighter)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 rounded-lg bg-[rgba(124,58,237,0.08)] border border-[rgba(124,58,237,0.15)]">
              <p className="text-xs text-[var(--color-text-secondary)]">Payments will be sent to your wallet:</p>
              <p className="text-xs font-mono text-[var(--color-primary-light)] mt-1">
                {publicKey?.toBase58().slice(0, 12)}...{publicKey?.toBase58().slice(-8)}
              </p>
            </div>

            <div>
              <label className="text-sm text-[var(--color-text-secondary)] mb-1 block">Client Name *</label>
              <input
                type="text"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="e.g. Acme Corp"
                className="input-field"
              />
            </div>

            <div>
              <label className="text-sm text-[var(--color-text-secondary)] mb-1 block">Client Wallet Address *</label>
              <input
                type="text"
                value={clientAddress}
                onChange={(e) => setClientAddress(e.target.value)}
                placeholder="Enter Solana address"
                className="input-field font-mono text-sm"
              />
            </div>

            <div>
              <label className="text-sm text-[var(--color-text-secondary)] mb-1 block flex justify-between">
                <span>Client Email</span>
                <span className="text-[10px] text-[var(--color-primary-light)] border border-[var(--color-primary-light)] px-1.5 py-0.5 rounded-full">New Feature!</span>
              </label>
              <input
                type="email"
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
                placeholder="client@company.com (Optional)"
                className="input-field"
              />
              <p className="text-[10px] text-[var(--color-text-secondary)] mt-1">If provided, this invoice will automatically appear in their PayFlow dashboard.</p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm text-[var(--color-text-secondary)] mb-1 block">Amount (SOL) *</label>
                <input
                  type="number"
                  value={invoiceAmount}
                  onChange={(e) => setInvoiceAmount(e.target.value)}
                  placeholder="0.00"
                  className="input-field"
                  step="0.001"
                />
              </div>
              <div>
                <label className="text-sm text-[var(--color-text-secondary)] mb-1 block">Due Date</label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="input-field"
                />
              </div>
            </div>

            <div>
              <label className="text-sm text-[var(--color-text-secondary)] mb-1 block">Description</label>
              <input
                type="text"
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                placeholder="What is this for?"
                className="input-field"
              />
            </div>

            <button
              onClick={handleCreate}
              disabled={!clientName || !clientAddress || !invoiceAmount || creating}
              className="btn-primary w-full flex items-center justify-center gap-2"
            >
              {creating ? (
                <><Loader2 className="w-5 h-5 animate-spin" /> Creating...</>
              ) : (
                <><FileText className="w-5 h-5" /> Create & Link Invoice</>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
