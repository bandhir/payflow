"use client";

import { useCallback, useEffect, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { RefreshCw, Coins, ImageOff } from "lucide-react";
import { fetchTokenBalances, type TokenBalance } from "@/lib/helius-das";
import { useNetwork, type NetworkId } from "@/providers/NetworkContext";

function networkToHelius(id: NetworkId): "mainnet" | "devnet" | null {
  if (id === "mainnet-beta") return "mainnet";
  if (id === "devnet") return "devnet";
  return null; // localhost — no Helius DAS
}

/**
 * Token balances widget — shows all SPL tokens + SOL via Helius DAS API.
 */
export function TokenBalances() {
  const { publicKey, connected } = useWallet();
  const { networkId } = useNetwork();
  const [tokens, setTokens] = useState<TokenBalance[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [totalValue, setTotalValue] = useState<number>(0);

  const heliusNet = networkToHelius(networkId);

  const fetchBalances = useCallback(async () => {
    if (!publicKey || !heliusNet) return;
    setLoading(true);
    const data = await fetchTokenBalances(publicKey.toBase58(), heliusNet);
    if (data) {
      setTokens(data);
      setTotalValue(
        data.reduce((sum, t) => sum + (t.valueUsd ?? 0), 0)
      );
    }
    setLoading(false);
  }, [publicKey, heliusNet]);

  useEffect(() => {
    fetchBalances();
  }, [fetchBalances]);

  if (!connected || !publicKey) return null;

  // On localhost, show a message that DAS isn't available
  if (!heliusNet) {
    return (
      <div className="glass-card p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-[rgba(124,58,237,0.15)]">
              <Coins className="w-5 h-5 text-[var(--color-primary-light)]" />
            </div>
            <h3 className="text-lg font-semibold">Token Balances</h3>
          </div>
        </div>
        <p className="text-sm text-[var(--color-text-secondary)] text-center py-4">
          Switch to Devnet or Mainnet to view token balances via Helius.
        </p>
      </div>
    );
  }

  return (
    <div className="glass-card p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-[rgba(124,58,237,0.15)]">
            <Coins className="w-5 h-5 text-[var(--color-primary-light)]" />
          </div>
          <div>
            <h3 className="text-lg font-semibold">Token Balances</h3>
            {totalValue > 0 && (
              <p className="text-xs text-[var(--color-text-secondary)]">
                Total ≈ ${totalValue.toFixed(2)}
              </p>
            )}
          </div>
        </div>
        <button
          onClick={fetchBalances}
          className="p-1.5 rounded-lg hover:bg-[var(--color-surface-lighter)] transition-all"
          title="Refresh balances"
        >
          <RefreshCw
            className={`w-4 h-4 text-[var(--color-text-secondary)] ${
              loading ? "animate-spin" : ""
            }`}
          />
        </button>
      </div>

      {/* Loading */}
      {loading && !tokens && (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="flex items-center gap-3 p-3 rounded-xl bg-[var(--color-surface-light)] animate-pulse"
            >
              <div className="w-8 h-8 rounded-full bg-[var(--color-surface-lighter)]" />
              <div className="flex-1">
                <div className="h-3 w-16 rounded bg-[var(--color-surface-lighter)] mb-2" />
                <div className="h-2 w-24 rounded bg-[var(--color-surface-lighter)]" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Token list */}
      {tokens && tokens.length > 0 ? (
        <div className="space-y-2">
          {tokens.map((token) => (
            <div
              key={token.mint}
              className="token-row"
            >
              {/* Token icon */}
              <div className="token-icon-wrap">
                {token.image ? (
                  <img
                    src={token.image}
                    alt={token.symbol}
                    className="token-icon-img"
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = "none";
                      (
                        e.target as HTMLImageElement
                      ).nextElementSibling?.classList.remove("hidden");
                    }}
                  />
                ) : null}
                <span
                  className={`token-icon-fallback ${token.image ? "hidden" : ""}`}
                >
                  {token.symbol === "SOL" ? "◎" : token.symbol.charAt(0)}
                </span>
              </div>

              {/* Token info */}
              <div className="token-info">
                <span className="token-symbol-label">{token.symbol}</span>
                <span className="token-name-label">{token.name}</span>
              </div>

              {/* Balance + Value */}
              <div className="token-balance-col">
                <span className="token-balance-amount">
                  {token.balance >= 1000
                    ? token.balance.toLocaleString(undefined, {
                        maximumFractionDigits: 2,
                      })
                    : token.balance >= 1
                    ? token.balance.toFixed(4)
                    : token.balance.toFixed(6)}
                </span>
                {token.valueUsd !== null && token.valueUsd > 0.01 && (
                  <span className="token-balance-usd">
                    ${token.valueUsd.toFixed(2)}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : tokens && tokens.length === 0 ? (
        <p className="text-sm text-[var(--color-text-secondary)] text-center py-4">
          No tokens found in this wallet.
        </p>
      ) : null}
    </div>
  );
}
