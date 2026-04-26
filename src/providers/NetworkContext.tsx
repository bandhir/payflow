"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

// ── Network definitions ──────────────────────────────────────────────
export type NetworkId = "localhost" | "devnet" | "mainnet-beta";

export interface NetworkInfo {
  id: NetworkId;
  label: string;
  rpcUrl: string;
  /** Solana Explorer cluster param, e.g. `?cluster=devnet` */
  explorerSuffix: string;
  /** Color used for the status dot / badge */
  color: string;
}

export const NETWORKS: Record<NetworkId, NetworkInfo> = {
  localhost: {
    id: "localhost",
    label: "Localhost",
    rpcUrl: "http://127.0.0.1:8899",
    explorerSuffix: "?cluster=custom&customUrl=http%3A%2F%2Flocalhost%3A8899",
    color: "#f59e0b", // amber
  },
  devnet: {
    id: "devnet",
    label: "Devnet",
    rpcUrl: "https://api.devnet.solana.com",
    explorerSuffix: "?cluster=devnet",
    color: "#06d6a0", // green
  },
  "mainnet-beta": {
    id: "mainnet-beta",
    label: "Mainnet",
    rpcUrl: "https://api.mainnet-beta.solana.com",
    explorerSuffix: "",
    color: "#7c3aed", // purple
  },
};

const STORAGE_KEY = "payflow-network";
const DEFAULT_NETWORK: NetworkId = "localhost";

// ── Context ──────────────────────────────────────────────────────────
interface NetworkContextValue {
  network: NetworkInfo;
  networkId: NetworkId;
  setNetworkId: (id: NetworkId) => void;
}

const NetworkContext = createContext<NetworkContextValue | null>(null);

export function useNetwork() {
  const ctx = useContext(NetworkContext);
  if (!ctx) throw new Error("useNetwork must be used within <NetworkProvider>");
  return ctx;
}

// ── Provider ─────────────────────────────────────────────────────────
export function NetworkProvider({ children }: { children: ReactNode }) {
  const [networkId, setNetworkIdRaw] = useState<NetworkId>(DEFAULT_NETWORK);

  // Hydrate from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY) as NetworkId | null;
      if (stored && NETWORKS[stored]) {
        setNetworkIdRaw(stored);
      }
    } catch {
      /* SSR / private browsing — ignore */
    }
  }, []);

  const setNetworkId = useCallback((id: NetworkId) => {
    setNetworkIdRaw(id);
    try {
      localStorage.setItem(STORAGE_KEY, id);
    } catch {
      /* ignore */
    }
  }, []);

  const network = useMemo(() => NETWORKS[networkId], [networkId]);

  const value = useMemo<NetworkContextValue>(
    () => ({ network, networkId, setNetworkId }),
    [network, networkId, setNetworkId]
  );

  return (
    <NetworkContext.Provider value={value}>{children}</NetworkContext.Provider>
  );
}
