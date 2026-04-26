/**
 * CoinGecko free API client for live crypto prices.
 * No API key required for the /simple/price endpoint.
 */

export interface CoinPrice {
  id: string;
  symbol: string;
  name: string;
  price: number;
  change24h: number;
  volume24h: number;
  marketCap: number;
  icon: string;
  color: string;
}

const COINS_CONFIG = [
  { id: "bitcoin", symbol: "BTC", name: "Bitcoin", icon: "₿", color: "#f7931a" },
  { id: "ethereum", symbol: "ETH", name: "Ethereum", icon: "Ξ", color: "#627eea" },
  { id: "solana", symbol: "SOL", name: "Solana", icon: "◎", color: "#9945ff" },
] as const;

/**
 * Fetch live prices for BTC, ETH, SOL from CoinGecko.
 * Free API — no key needed, ~10-30 req/min rate limit.
 *
 * Includes retry logic and timeout to handle wallet extension
 * fetch interception (Backpack, Rabby, etc.).
 */
export async function fetchCryptoPrices(): Promise<CoinPrice[] | null> {
  const ids = COINS_CONFIG.map((c) => c.id).join(",");
  const url = `https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=usd&include_24hr_change=true&include_24hr_vol=true&include_market_cap=true`;

  // Retry up to 2 times with a short delay
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000); // 8s timeout

      const res = await fetch(url, {
        signal: controller.signal,
        cache: "no-store",
        headers: {
          Accept: "application/json",
        },
      });

      clearTimeout(timeout);

      if (!res.ok) {
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 1000));
          continue;
        }
        return null;
      }

      const data = await res.json();

      return COINS_CONFIG.map((coin) => {
        const d = data[coin.id];
        if (!d) return null;
        return {
          id: coin.id,
          symbol: coin.symbol,
          name: coin.name,
          price: d.usd ?? 0,
          change24h: d.usd_24h_change ?? 0,
          volume24h: d.usd_24h_vol ?? 0,
          marketCap: d.usd_market_cap ?? 0,
          icon: coin.icon,
          color: coin.color,
        };
      }).filter(Boolean) as CoinPrice[];
    } catch (err: any) {
      if (attempt === 0) {
        // Wait before retrying — extension interference is often transient
        await new Promise((r) => setTimeout(r, 1500));
        continue;
      }
      // Only log on final failure to avoid console spam
      console.warn("CoinGecko: prices unavailable (may be blocked by a browser extension)");
      return null;
    }
  }

  return null;
}

/** Format a number as compact currency, e.g. $1.2T, $340B */
export function formatCompact(n: number): string {
  if (n >= 1e12) return `$${(n / 1e12).toFixed(1)}T`;
  if (n >= 1e9) return `$${(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(1)}K`;
  return `$${n.toFixed(2)}`;
}
