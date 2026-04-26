"use client";

import { useEffect, useState, useCallback, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useWallet } from "@solana/wallet-adapter-react";
import { useConnection } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import {
  PublicKey,
  Transaction,
  SystemProgram,
  LAMPORTS_PER_SOL,
} from "@solana/web3.js";
import {
  FileText,
  CheckCircle2,
  Wallet,
  Loader2,
  ArrowRight,
  AlertCircle,
  ExternalLink,
  Copy,
  Shield,
  LayoutDashboard,
} from "lucide-react";
import Link from "next/link";
import { useNetwork } from "@/providers/NetworkContext";

/**
 * Public payment page — clients use this link to pay invoices.
 *
 * Invoice data is encoded in query params:
 *   /pay?to=<recipient>&amount=<sol>&memo=<text>&id=<invoiceId>&client=<name>
 *
 * After a successful payment, the transaction signature is displayed
 * and the payer can copy it. The invoice creator can then verify payment
 * from their dashboard.
 */
function PayContent() {
  const searchParams = useSearchParams();
  const { publicKey, connected, sendTransaction } = useWallet();
  const { setVisible: setModalVisible } = useWalletModal();
  const { connection } = useConnection();
  const { network } = useNetwork();

  // Parse invoice data from URL params
  const recipientAddress = searchParams.get("to") || "";
  const amount = parseFloat(searchParams.get("amount") || "0");
  const memo = searchParams.get("memo") || "";
  const invoiceId = searchParams.get("id") || "";
  const clientName = searchParams.get("client") || "";

  const [status, setStatus] = useState<
    "idle" | "confirming" | "sending" | "success" | "error"
  >("idle");
  const [txSignature, setTxSignature] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [copied, setCopied] = useState(false);

  // Validate params
  const isValid = recipientAddress && amount > 0;

  const handlePay = useCallback(async () => {
    if (!publicKey || !isValid) return;

    try {
      setStatus("confirming");

      const recipientPubkey = new PublicKey(recipientAddress);
      const lamports = Math.round(amount * LAMPORTS_PER_SOL);

      const tx = new Transaction().add(
        SystemProgram.transfer({
          fromPubkey: publicKey,
          toPubkey: recipientPubkey,
          lamports,
        })
      );

      setStatus("sending");
      const signature = await sendTransaction(tx, connection);

      // Wait for confirmation
      await connection.confirmTransaction(signature, "confirmed");

      setTxSignature(signature);
      setStatus("success");

      // Update invoice in Supabase
      try {
        if (invoiceId) {
          const { invoicesDb } = await import("@/lib/invoicesDb");
          await invoicesDb.updateStatus(invoiceId, "released", {
            tx_signature: signature,
            paid_at: new Date().toISOString(),
          });
        }
      } catch (err) {
        console.error("Failed to update Supabase:", err);
      }

      // Push a "paid" notification so the bell picks it up
      try {
        const NOTIF_KEY = "payflow-notifications";
        const existing = JSON.parse(
          localStorage.getItem(NOTIF_KEY) || "[]"
        );
        const paidNotif = {
          id: `inv-paid-${invoiceId}-${Date.now()}`,
          type: "invoice_paid",
          title: "Invoice Paid",
          description: `${clientName || "Client"} paid ${amount} SOL`,
          time: new Date().toISOString(),
          read: false,
          txSignature: signature,
        };
        const updatedNotifs = [paidNotif, ...existing].slice(0, 30);
        localStorage.setItem(NOTIF_KEY, JSON.stringify(updatedNotifs));

        window.dispatchEvent(
          new StorageEvent("storage", {
            key: NOTIF_KEY,
            newValue: JSON.stringify(updatedNotifs),
          })
        );
      } catch {}
    } catch (err: any) {
      console.error("Payment failed:", err);
      setErrorMsg(
        err.message?.includes("rejected")
          ? "Transaction was rejected in your wallet."
          : err.message || "Payment failed. Please try again."
      );
      setStatus("error");
    }
  }, [
    publicKey,
    recipientAddress,
    amount,
    invoiceId,
    sendTransaction,
    connection,
    isValid,
  ]);

  const copySignature = () => {
    navigator.clipboard.writeText(txSignature);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // ── Invalid link ─────────────────────────────────────────────
  if (!isValid) {
    return (
      <div className="min-h-screen bg-[var(--color-bg)] flex items-center justify-center p-6">
        <div className="glass-card max-w-md w-full p-8 text-center">
          <AlertCircle className="w-12 h-12 mx-auto mb-4 text-[var(--color-error)]" />
          <h1 className="text-xl font-bold mb-2">Invalid Payment Link</h1>
          <p className="text-sm text-[var(--color-text-secondary)]">
            This payment link is missing required information. Please ask the
            invoice sender for a new link.
          </p>
        </div>
      </div>
    );
  }

  // ── Success state ─────────────────────────────────────────────
  if (status === "success") {
    return (
      <div className="min-h-screen bg-[var(--color-bg)] flex items-center justify-center p-6">
        <div className="glass-card max-w-md w-full p-8 text-center space-y-5 animate-fade-in">
          <div className="w-16 h-16 rounded-full bg-[rgba(34,197,94,0.15)] flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8 text-[var(--color-success)]" />
          </div>
          <h1 className="text-2xl font-bold text-[var(--color-success)]">
            Payment Successful!
          </h1>
          <p className="text-sm text-[var(--color-text-secondary)]">
            You&apos;ve sent <strong>{amount} SOL</strong> to{" "}
            {clientName || "the invoice owner"}.
          </p>

          {/* Transaction signature */}
          <div className="bg-[var(--color-surface-light)] rounded-xl p-4 space-y-2">
            <p className="text-xs text-[var(--color-text-secondary)]">
              Transaction Signature
            </p>
            <div className="flex items-center gap-2">
              <code className="text-xs font-mono text-[var(--color-text-primary)] truncate flex-1">
                {txSignature}
              </code>
              <button
                onClick={copySignature}
                className="p-1.5 rounded-lg hover:bg-[var(--color-surface-lighter)] flex-shrink-0"
              >
                {copied ? (
                  <span className="text-xs text-[var(--color-accent)]">✓</span>
                ) : (
                  <Copy className="w-3.5 h-3.5 text-[var(--color-text-secondary)]" />
                )}
              </button>
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <a
              href={`https://explorer.solana.com/tx/${txSignature}${network.explorerSuffix}`}
              target="_blank"
              rel="noreferrer"
              className="btn-secondary flex items-center justify-center gap-2 w-full no-underline"
            >
              <ExternalLink className="w-4 h-4" /> View on Explorer
            </a>
            
            <Link 
              href="/dashboard"
              className="btn-primary flex items-center justify-center gap-2 w-full no-underline"
            >
              <LayoutDashboard className="w-4 h-4" /> Return to Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ── Main payment form ─────────────────────────────────────────
  return (
    <div className="min-h-screen bg-[var(--color-bg)] flex items-center justify-center p-6">
      <div className="glass-card max-w-md w-full p-8 space-y-6 animate-fade-in">
        {/* Header */}
        <div className="text-center">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[var(--color-primary)] to-[var(--color-accent)] flex items-center justify-center mx-auto mb-4">
            <FileText className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-xl font-bold">Payment Request</h1>
          <p className="text-sm text-[var(--color-text-secondary)] mt-1">
            {clientName
              ? `${clientName} is requesting payment`
              : "You've received a payment request"}
          </p>
        </div>

        {/* Invoice details */}
        <div className="space-y-3 bg-[var(--color-surface-light)] rounded-xl p-4">
          {memo && (
            <div className="flex justify-between items-start">
              <span className="text-xs text-[var(--color-text-secondary)]">
                Description
              </span>
              <span className="text-sm text-[var(--color-text-primary)] text-right max-w-[200px]">
                {memo}
              </span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-xs text-[var(--color-text-secondary)]">
              Amount
            </span>
            <span className="text-lg font-bold text-[var(--color-text-primary)]">
              {amount} SOL
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-xs text-[var(--color-text-secondary)]">
              To
            </span>
            <span className="text-xs font-mono text-[var(--color-text-secondary)]">
              {recipientAddress.slice(0, 6)}...{recipientAddress.slice(-4)}
            </span>
          </div>
          {invoiceId && (
            <div className="flex justify-between">
              <span className="text-xs text-[var(--color-text-secondary)]">
                Invoice
              </span>
              <span className="text-xs text-[var(--color-text-secondary)]">
                {invoiceId}
              </span>
            </div>
          )}
        </div>

        {/* Trust badge */}
        <div className="flex items-center gap-2 p-3 rounded-lg bg-[rgba(124,58,237,0.08)] border border-[rgba(124,58,237,0.15)]">
          <Shield className="w-4 h-4 text-[var(--color-primary-light)] flex-shrink-0" />
          <p className="text-xs text-[var(--color-text-secondary)]">
            Payments are processed directly on Solana. No third party holds your
            funds.
          </p>
        </div>

        {/* Error state */}
        {status === "error" && (
          <div className="p-3 rounded-lg bg-[rgba(239,68,68,0.1)] border border-[rgba(239,68,68,0.2)]">
            <p className="text-sm text-[var(--color-error)]">{errorMsg}</p>
          </div>
        )}

        {/* Action buttons */}
        {!connected ? (
          <button
            onClick={() => setModalVisible(true)}
            className="btn-primary w-full flex items-center justify-center gap-2"
          >
            <Wallet className="w-5 h-5" /> Connect Wallet to Pay
          </button>
        ) : (
          <button
            onClick={handlePay}
            disabled={status === "confirming" || status === "sending"}
            className="btn-primary w-full flex items-center justify-center gap-2"
          >
            {status === "confirming" ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" /> Confirm in
                wallet...
              </>
            ) : status === "sending" ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" /> Sending payment...
              </>
            ) : (
              <>
                Pay {amount} SOL <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        )}

        <p className="text-center text-[10px] text-[var(--color-text-secondary)]">
          Powered by PayFlow on Solana
        </p>
      </div>
    </div>
  );
}

export default function PayPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--color-bg)] flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-[var(--color-primary)]" />
        </div>
      }
    >
      <PayContent />
    </Suspense>
  );
}
