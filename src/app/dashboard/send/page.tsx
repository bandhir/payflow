"use client";

import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { PublicKey, SystemProgram, Transaction, LAMPORTS_PER_SOL } from "@solana/web3.js";
import { useState } from "react";
import { supabase } from "@/lib/supabase";
import {
  Send,
  ArrowDownLeft,
  Copy,
  QrCode,
  Check,
  Loader2,
} from "lucide-react";

export default function SendReceivePage() {
  const { publicKey, connected, sendTransaction } = useWallet();
  const { connection } = useConnection();
  const [activeTab, setActiveTab] = useState<"send" | "receive">("send");
  const [asset, setAsset] = useState<"USDC" | "SOL">("SOL");
  const [recipient, setRecipient] = useState("");
  const [amount, setAmount] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleSend = async () => {
    if (!publicKey) return;
    try {
      setSending(true);
      const targetPubkey = new PublicKey(recipient);
      let lamports = 0;
      let sentAmount = parseFloat(amount);

      if (asset === "SOL") {
        lamports = sentAmount * LAMPORTS_PER_SOL;
      } else {
        const { fetchCryptoPrices } = await import("@/lib/coingecko");
        const prices = await fetchCryptoPrices();
        const solPriceObj = prices?.find((p) => p.id === "solana");
        const solPrice = solPriceObj ? solPriceObj.price : 150;
        
        const requiredSol = sentAmount / solPrice;
        lamports = Math.round(requiredSol * LAMPORTS_PER_SOL);
        console.log(`[Auto-Convert] Sending $${sentAmount} USDC requires ${requiredSol.toFixed(4)} SOL`);
      }

      const transaction = new Transaction().add(
        SystemProgram.transfer({
          fromPubkey: publicKey,
          toPubkey: targetPubkey,
          lamports,
        })
      );

      const {
        context: { slot: minContextSlot },
        value: { blockhash, lastValidBlockHeight }
      } = await connection.getLatestBlockhashAndContext();

      const signature = await sendTransaction(transaction, connection, { minContextSlot });
      await connection.confirmTransaction({ blockhash, lastValidBlockHeight, signature });

      // Store in Supabase
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await supabase.from('transactions').insert({
          user_id: user.id,
          type: 'sent',
          amount: sentAmount,
          token: asset,
          status: 'confirmed',
          signature: signature,
          recipient_address: recipient,
        });
      }

      setSent(true);
      setTimeout(() => {
        setSent(false);
        setRecipient("");
        setAmount("");
      }, 3000);
    } catch (error) {
      console.error("Transaction failed:", error);
      alert("Transaction failed! Make sure you have enough Devnet SOL and the address is valid.");
    } finally {
      setSending(false);
    }
  };

  const copyAddress = () => {
    if (publicKey) {
      navigator.clipboard.writeText(publicKey.toBase58());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (!connected || !publicKey) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] animate-fade-in">
        <h2 className="text-2xl font-bold mb-2">Send & Receive</h2>
        <p className="text-[var(--color-text-secondary)] text-center max-w-md">
          Please connect your Phantom wallet to send and receive tokens.
        </p>
      </div>
    );
  }



  return (
    <div className="max-w-lg mx-auto space-y-6 animate-fade-in">
      <h2 className="text-2xl font-bold">Send & Receive</h2>

      {/* Tab Switcher */}
      <div className="flex gap-2 p-1 rounded-xl bg-[var(--color-surface-light)]">
        <button
          onClick={() => setActiveTab("send")}
          className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-lg font-semibold text-sm transition-all ${
            activeTab === "send"
              ? "bg-gradient-to-r from-[var(--color-primary)] to-[var(--color-primary-dark)] text-white"
              : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
          }`}
        >
          <Send className="w-4 h-4" /> Send
        </button>
        <button
          onClick={() => setActiveTab("receive")}
          className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-lg font-semibold text-sm transition-all ${
            activeTab === "receive"
              ? "bg-gradient-to-r from-[var(--color-accent-dark)] to-[var(--color-accent)] text-white"
              : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
          }`}
        >
          <ArrowDownLeft className="w-4 h-4" /> Receive
        </button>
      </div>

      {activeTab === "send" ? (
        <div className="glass-card p-6 space-y-5">
          {/* Asset Switcher */}
          <div className="flex gap-2">
            <button
              onClick={() => setAsset("SOL")}
              className={`flex-1 flex items-center justify-center gap-2 py-2 border rounded-lg text-sm font-semibold transition-colors ${
                asset === "SOL" 
                  ? "border-[var(--color-primary)] bg-[rgba(124,58,237,0.1)] text-[var(--color-primary-light)]"
                  : "border-[var(--color-border)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-lighter)]"
              }`}
            >
              <div className="w-5 h-5 rounded-full bg-black flex items-center justify-center border border-gray-700">
                <span className="text-[10px] text-[#14F195] font-bold">◎</span>
              </div>
              SOL
            </button>
            <button
              onClick={() => setAsset("USDC")}
              className={`flex-1 flex items-center justify-center gap-2 py-2 border rounded-lg text-sm font-semibold transition-colors ${
                asset === "USDC" 
                  ? "border-[#2775ca] bg-[rgba(39,117,202,0.1)] text-[#2775ca]"
                  : "border-[var(--color-border)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-lighter)]"
              }`}
            >
              <div className="w-5 h-5 rounded-full bg-[#2775ca] flex items-center justify-center text-white">
                <span className="text-[10px] font-bold">$</span>
              </div>
              USDC
            </button>
          </div>

          <div>
            <label className="text-sm text-[var(--color-text-secondary)] mb-2 block">
              Recipient Address
            </label>
            <input
              type="text"
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              placeholder="Enter wallet address or .sol domain"
              className="input-field"
            />
          </div>

          <div>
            <label className="text-sm text-[var(--color-text-secondary)] mb-2 block">
              Amount ({asset})
            </label>
            <div className="relative">
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="input-field text-2xl font-bold pr-20"
              />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-[var(--color-text-secondary)]">
                {asset}
              </span>
            </div>
            <div className="flex gap-2 mt-3">
              {asset === "SOL" ? (
                ["0.1", "0.5", "1.0", "2.0"].map((val) => (
                  <button
                    key={val}
                    onClick={() => setAmount(val)}
                    className="btn-secondary text-xs py-2 px-3 flex-1"
                  >
                    {val} SOL
                  </button>
                ))
              ) : (
                ["10", "50", "100", "500"].map((val) => (
                  <button
                    key={val}
                    onClick={() => setAmount(val)}
                    className="btn-secondary text-xs py-2 px-3 flex-1"
                  >
                    ${val}
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Fee info */}
          <div className="flex justify-between text-sm p-3 rounded-lg bg-[var(--color-surface-lighter)]">
            <span className="text-[var(--color-text-secondary)]">
              Network Fee
            </span>
            <span className="text-[var(--color-accent)] font-semibold">
              &lt; $0.01
            </span>
          </div>

          <button
            onClick={handleSend}
            disabled={!recipient || !amount || sending}
            className="btn-primary w-full flex items-center justify-center gap-2"
          >
            {sending ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" /> Sending...
              </>
            ) : sent ? (
              <>
                <Check className="w-5 h-5" /> Sent!
              </>
            ) : (
              <>
                <Send className="w-5 h-5" /> Send {asset}
              </>
            )}
          </button>
        </div>
      ) : (
        <div className="glass-card p-6 space-y-5 text-center">
          {/* QR Code placeholder */}
          <div className="w-48 h-48 mx-auto rounded-2xl bg-white p-4 flex items-center justify-center">
            <QrCode className="w-32 h-32 text-[var(--color-surface)]" />
          </div>

          <div>
            <p className="text-sm text-[var(--color-text-secondary)] mb-2">
              Your Wallet Address
            </p>
            <div className="flex items-center justify-center gap-2">
              <code className="text-sm font-mono text-[var(--color-primary-light)] bg-[var(--color-surface-lighter)] px-3 py-2 rounded-lg">
                {publicKey.toBase58().slice(0, 12)}...
                {publicKey.toBase58().slice(-8)}
              </code>
              <button
                onClick={copyAddress}
                className="p-2 rounded-lg hover:bg-[var(--color-surface-lighter)] transition-colors"
              >
                {copied ? (
                  <Check className="w-4 h-4 text-[var(--color-accent)]" />
                ) : (
                  <Copy className="w-4 h-4 text-[var(--color-text-secondary)]" />
                )}
              </button>
            </div>
          </div>

          <p className="text-xs text-[var(--color-text-secondary)]">
            Share this address to receive SOL and SPL tokens (like USDC)
          </p>

          <button onClick={copyAddress} className="btn-primary w-full">
            {copied ? "Copied!" : "Copy Full Address"}
          </button>
        </div>
      )}
    </div>
  );
}
