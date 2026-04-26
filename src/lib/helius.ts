/**
 * Helius Enhanced Transactions API client.
 *
 * Docs: https://docs.helius.dev/solana-apis/enhanced-transactions-api
 *
 * Supports mainnet and devnet via different base URLs.
 * Localhost falls back to raw RPC (Helius doesn't support local validators).
 */

export type HeliusNetwork = "mainnet" | "devnet";

const BASE_URLS: Record<HeliusNetwork, string> = {
  mainnet: "https://api-mainnet.helius-rpc.com",
  devnet: "https://api-devnet.helius-rpc.com",
};

export interface HeliusTransaction {
  description: string;
  type: string;
  source: string;
  fee: number;
  feePayer: string;
  signature: string;
  slot: number;
  timestamp: number;
  nativeTransfers: {
    fromUserAccount: string;
    toUserAccount: string;
    amount: number; // in lamports
  }[];
  tokenTransfers: {
    fromUserAccount: string;
    toUserAccount: string;
    fromTokenAccount: string;
    toTokenAccount: string;
    tokenAmount: number;
    mint: string;
  }[];
  transactionError?: { error: string } | null;
}

/**
 * Fetch parsed transaction history for a wallet address via Helius.
 *
 * @param address  Solana wallet address (base58)
 * @param network  "mainnet" | "devnet"
 * @param limit    Max transactions to return (Helius default is 100)
 * @returns        Array of parsed transactions, or null on failure
 */
export async function fetchHeliusTransactions(
  address: string,
  network: HeliusNetwork,
  limit: number = 10
): Promise<HeliusTransaction[] | null> {
  const apiKey = process.env.NEXT_PUBLIC_HELIUS_API_KEY;
  if (!apiKey) {
    console.warn("NEXT_PUBLIC_HELIUS_API_KEY not set, skipping Helius fetch");
    return null;
  }

  const baseUrl = BASE_URLS[network];
  const url = `${baseUrl}/v0/addresses/${address}/transactions?api-key=${apiKey}&limit=${limit}`;

  try {
    const response = await fetch(url);

    if (!response.ok) {
      // Don't spam console for expected failures
      if (response.status !== 429) {
        console.warn(`Helius API ${response.status}: ${response.statusText}`);
      }
      return null;
    }

    const data: HeliusTransaction[] = await response.json();
    return data;
  } catch (err) {
    console.error("Helius fetch failed:", err);
    return null;
  }
}

// ── Helpers for formatting Helius data for the dashboard ─────────────

/** Human-friendly type labels for common Helius transaction types */
const TYPE_LABELS: Record<string, string> = {
  TRANSFER: "Transfer",
  SWAP: "Swap",
  NFT_SALE: "NFT Sale",
  NFT_LISTING: "NFT Listing",
  NFT_BID: "NFT Bid",
  NFT_MINT: "NFT Mint",
  STAKE_SOL: "Stake SOL",
  UNSTAKE_SOL: "Unstake SOL",
  COMPRESSED_NFT_MINT: "Compressed NFT Mint",
  TOKEN_MINT: "Token Mint",
  BURN: "Burn",
  UNKNOWN: "Transaction",
};

/**
 * Format a Helius transaction into the shape the dashboard expects.
 */
export function formatHeliusTx(
  tx: HeliusTransaction,
  walletAddress: string
) {
  // Determine direction from native transfers
  let amount = 0;
  let type: "sent" | "received" | "swap" | "unknown" = "unknown";
  let token = "SOL";

  // Check token transfers first (USDC, SPL tokens, etc.)
  if (tx.tokenTransfers && tx.tokenTransfers.length > 0) {
    const incoming = tx.tokenTransfers.filter(
      (t) => t.toUserAccount === walletAddress
    );
    const outgoing = tx.tokenTransfers.filter(
      (t) => t.fromUserAccount === walletAddress
    );

    if (incoming.length > 0 && outgoing.length > 0) {
      type = "swap";
      amount = incoming[0].tokenAmount;
      token = "TOKEN";
    } else if (incoming.length > 0) {
      type = "received";
      amount = incoming[0].tokenAmount;
      token = "TOKEN";
    } else if (outgoing.length > 0) {
      type = "sent";
      amount = outgoing[0].tokenAmount;
      token = "TOKEN";
    }
  }

  // Fallback to native (SOL) transfers
  if (type === "unknown" && tx.nativeTransfers && tx.nativeTransfers.length > 0) {
    const incoming = tx.nativeTransfers
      .filter((t) => t.toUserAccount === walletAddress)
      .reduce((sum, t) => sum + t.amount, 0);
    const outgoing = tx.nativeTransfers
      .filter((t) => t.fromUserAccount === walletAddress)
      .reduce((sum, t) => sum + t.amount, 0);

    const net = (incoming - outgoing) / 1e9; // lamports → SOL
    amount = Math.abs(net);
    type = net >= 0 ? "received" : "sent";
    token = "SOL";
  }

  // If it's a swap type from Helius
  if (tx.type === "SWAP") {
    type = "swap";
  }

  const typeLabel = TYPE_LABELS[tx.type] || tx.type?.replace(/_/g, " ") || "Transaction";

  return {
    id: tx.signature,
    type,
    typeLabel,
    description: tx.description || typeLabel,
    amount:
      type === "received"
        ? `+${amount.toFixed(4)}`
        : type === "sent"
        ? `-${amount.toFixed(4)}`
        : amount.toFixed(4),
    token,
    time: tx.timestamp
      ? new Date(tx.timestamp * 1000).toLocaleString()
      : "Just now",
    status: tx.transactionError ? "failed" : "confirmed",
    signature: tx.signature,
    source: tx.source,
    fee: tx.fee,
  };
}
