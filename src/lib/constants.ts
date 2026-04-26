import { PublicKey } from "@solana/web3.js";

// Program ID from your Anchor.toml
export const PROGRAM_ID = new PublicKey(
  "3ckJnsXf8vH5BaP4V94cXCkSPXHoAS2a4kQDSkhmdGJi"
);

// PDA Seeds
export const USER_SEED = "payflow_user";
export const INVOICE_SEED = "payflow_invoice";
export const ESCROW_SEED = "payflow_escrow";
export const YIELD_VAULT_SEED = "payflow_yield";

// Platform Fee (0.5%)
export const PLATFORM_FEE_BPS = 50;
export const BPS_DENOMINATOR = 10_000;

// Devnet fake USDC - we'll create this at runtime
export const USDC_DECIMALS = 6;

// Cluster
export const CLUSTER = "devnet";
export const RPC_ENDPOINT = "https://api.devnet.solana.com";
