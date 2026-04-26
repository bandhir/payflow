"use client";

import { useEffect, useState } from "react";
import { TrendingUp, TrendingDown, RefreshCw } from "lucide-react";
import {
  fetchCryptoPrices,
  formatCompact,
  type CoinPrice,
} from "@/lib/coingecko";

/**
 * Live crypto price ticker — shows BTC, ETH, SOL with 24h change.
 * Auto-refreshes every 60 seconds.
 */
export function PriceTicker() {
  const [prices, setPrices] = useState<CoinPrice[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const fetchPrices = async () => {
    setLoading(true);
    setFailed(false);
    const data = await fetchCryptoPrices();
    if (data) {
      setPrices(data);
      setLastUpdated(new Date());
    } else if (!prices) {
      // Only mark as failed if we have no cached data
      setFailed(true);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchPrices();
    const interval = setInterval(fetchPrices, 60_000);
    return () => clearInterval(interval);
  }, []);

  if (!prices && loading) {
    return (
      <div className="price-ticker-grid">
        {[0, 1, 2].map((i) => (
          <div key={i} className="price-card price-card-skeleton">
            <div className="price-skeleton-line price-skeleton-short" />
            <div className="price-skeleton-line price-skeleton-long" />
            <div className="price-skeleton-line price-skeleton-medium" />
          </div>
        ))}
      </div>
    );
  }

  if (!prices && failed) {
    return (
      <div className="price-ticker-wrapper">
        <div className="price-ticker-header">
          <h3 className="price-ticker-title">Market Prices</h3>
          <button onClick={fetchPrices} className="price-refresh-btn" title="Retry">
            <RefreshCw className={`price-refresh-icon ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
        <div className="price-ticker-grid">
          {[
            { icon: "₿", symbol: "BTC", color: "#f7931a" },
            { icon: "Ξ", symbol: "ETH", color: "#627eea" },
            { icon: "◎", symbol: "SOL", color: "#9945ff" },
          ].map((c) => (
            <div key={c.symbol} className="price-card" style={{ opacity: 0.5 }}>
              <div className="price-card-header">
                <div className="price-coin-info">
                  <span className="price-coin-icon" style={{ color: c.color }}>{c.icon}</span>
                  <span className="price-coin-symbol">{c.symbol}</span>
                </div>
              </div>
              <p className="price-value" style={{ fontSize: "1rem" }}>Unavailable</p>
              <p className="text-[10px] text-[var(--color-text-secondary)] mt-1">Click ↻ to retry</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!prices) return null;

  return (
    <div className="price-ticker-wrapper">
      <div className="price-ticker-header">
        <h3 className="price-ticker-title">Market Prices</h3>
        <div className="price-ticker-meta">
          {lastUpdated && (
            <span className="price-ticker-updated">
              {lastUpdated.toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          )}
          <button
            onClick={fetchPrices}
            className="price-refresh-btn"
            title="Refresh prices"
          >
            <RefreshCw
              className={`price-refresh-icon ${loading ? "animate-spin" : ""}`}
            />
          </button>
        </div>
      </div>

      <div className="price-ticker-grid">
        {prices.map((coin) => {
          const isPositive = coin.change24h >= 0;
          return (
            <div key={coin.id} className="price-card">
              {/* Coin header */}
              <div className="price-card-header">
                <div className="price-coin-info">
                  <span
                    className="price-coin-icon"
                    style={{ color: coin.color }}
                  >
                    {coin.icon}
                  </span>
                  <div>
                    <span className="price-coin-symbol">{coin.symbol}</span>
                    <span className="price-coin-name">{coin.name}</span>
                  </div>
                </div>
                <span
                  className={`price-change-badge ${
                    isPositive ? "price-change-up" : "price-change-down"
                  }`}
                >
                  {isPositive ? (
                    <TrendingUp className="price-change-icon" />
                  ) : (
                    <TrendingDown className="price-change-icon" />
                  )}
                  {Math.abs(coin.change24h).toFixed(2)}%
                </span>
              </div>

              {/* Price */}
              <p className="price-value">
                $
                {coin.price >= 1
                  ? coin.price.toLocaleString(undefined, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })
                  : coin.price.toFixed(4)}
              </p>

              {/* Market cap */}
              <div className="price-card-footer">
                <span className="price-mcap-label">MCap</span>
                <span className="price-mcap-value">
                  {formatCompact(coin.marketCap)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
