/**
 * Helius DAS (Digital Asset Standard) API client.
 * Fetches fungible token balances for a wallet address.
 *
 * Uses the JSON-RPC searchAssets method which supports fungible token filtering.
 */

export interface TokenBalance {
  mint: string;
  name: string;
  symbol: string;
  image: string | null;
  balance: number;
  decimals: number;
  /** USD price per token (from Helius if available) */
  priceUsd: number | null;
  /** Total USD value of holdings */
  valueUsd: number | null;
}

type HeliusNetwork = "mainnet" | "devnet";

const BASE_URLS: Record<HeliusNetwork, string> = {
  mainnet: "https://mainnet.helius-rpc.com",
  devnet: "https://devnet.helius-rpc.com",
};

/**
 * Fetch all fungible token balances for a wallet via Helius DAS API.
 */
export async function fetchTokenBalances(
  walletAddress: string,
  network: HeliusNetwork
): Promise<TokenBalance[] | null> {
  const apiKey = process.env.NEXT_PUBLIC_HELIUS_API_KEY;
  if (!apiKey) return null;

  const baseUrl = BASE_URLS[network];
  const url = `${baseUrl}/?api-key=${apiKey}`;

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: "payflow-tokens",
        method: "searchAssets",
        params: {
          ownerAddress: walletAddress,
          tokenType: "fungible",
          displayOptions: {
            showNativeBalance: true,
            showGrandTotal: true,
          },
        },
      }),
    });

    if (!response.ok) return null;

    const data = await response.json();

    if (data.error) {
      console.warn("Helius DAS error:", data.error);
      return null;
    }

    const result = data.result;
    const tokens: TokenBalance[] = [];

    // Add native SOL balance if available
    if (result?.nativeBalance) {
      const solBal = result.nativeBalance;
      tokens.push({
        mint: "So11111111111111111111111111111111111111112",
        name: "Solana",
        symbol: "SOL",
        image: null,
        balance: (solBal.lamports ?? 0) / 1e9,
        decimals: 9,
        priceUsd: solBal.price_per_sol ?? null,
        valueUsd: solBal.total_price ?? null,
      });
    }

    // Add SPL token balances
    if (result?.items && Array.isArray(result.items)) {
      for (const item of result.items) {
        if (!item.token_info) continue;

        const tokenInfo = item.token_info;
        const metadata = item.content?.metadata;
        const links = item.content?.links;

        const decimals = tokenInfo.decimals ?? 0;
        const rawBalance = tokenInfo.balance ?? 0;
        const balance = rawBalance / Math.pow(10, decimals);

        // Skip dust (< 0.001 value)
        if (balance <= 0) continue;

        tokens.push({
          mint: item.id,
          name: metadata?.name || tokenInfo.symbol || "Unknown Token",
          symbol: tokenInfo.symbol || "???",
          image: links?.image ?? null,
          balance,
          decimals,
          priceUsd: tokenInfo.price_info?.price_per_token ?? null,
          valueUsd: tokenInfo.price_info?.total_price ?? null,
        });
      }
    }

    // Sort by USD value descending, then by balance
    tokens.sort((a, b) => {
      const aVal = a.valueUsd ?? 0;
      const bVal = b.valueUsd ?? 0;
      if (bVal !== aVal) return bVal - aVal;
      return b.balance - a.balance;
    });

    return tokens;
  } catch (err) {
    console.error("Helius DAS fetch failed:", err);
    return null;
  }
}
