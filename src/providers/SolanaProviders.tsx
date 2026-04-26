"use client";

import {
  ConnectionProvider,
  WalletProvider,
} from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import { PhantomWalletAdapter } from "@solana/wallet-adapter-phantom";
import { BackpackWalletAdapter } from "@solana/wallet-adapter-backpack";
import { CoinbaseWalletAdapter } from "@solana/wallet-adapter-coinbase";
import { useMemo, type ReactNode } from "react";
import { NetworkProvider, useNetwork } from "./NetworkContext";

// Import wallet adapter default styles
import "@solana/wallet-adapter-react-ui/styles.css";

/**
 * Inner wrapper — must live inside <NetworkProvider> so useNetwork() works.
 */
function SolanaConnectionWrapper({ children }: { children: ReactNode }) {
  const { network } = useNetwork();

  // Explicit adapters for wallets that need them.
  // Wallets implementing the Wallet Standard (e.g. Rabby, Phantom newer versions)
  // are auto-detected and will appear in the modal without an adapter here.
  const wallets = useMemo(
    () => [
      new PhantomWalletAdapter(),
      new BackpackWalletAdapter(),
      new CoinbaseWalletAdapter(),
    ],
    []
  );

  // `key` forces React to re-mount the ConnectionProvider when the
  // endpoint changes, which resets the internal Connection object.
  return (
    <ConnectionProvider key={network.id} endpoint={network.rpcUrl}>
      <WalletProvider wallets={wallets} autoConnect>
        <WalletModalProvider>{children}</WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}

/**
 * Top-level wrapper used in layout.tsx.
 * Provides both network selection and Solana wallet context.
 */
export function SolanaProviders({ children }: { children: ReactNode }) {
  return (
    <NetworkProvider>
      <SolanaConnectionWrapper>{children}</SolanaConnectionWrapper>
    </NetworkProvider>
  );
}
