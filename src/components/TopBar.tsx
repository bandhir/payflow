"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { Search, LogOut, Wallet, ChevronDown, Power } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { NotificationBell } from "@/components/NotificationBell";
import { useState, useEffect, useRef, useCallback } from "react";

export function TopBar() {
  const [session, setSession] = useState<any>(null);
  const { publicKey, wallet, connected, disconnect, connecting } = useWallet();
  const { setVisible: setModalVisible } = useWalletModal();
  const [showDropdown, setShowDropdown] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Auto-reset: if a wallet is selected but not connected after a timeout,
  // disconnect so the user isn't stuck on a wallet name they can't use.
  useEffect(() => {
    if (wallet && !connected && !connecting) {
      const timer = setTimeout(() => {
        // If still not connected after 500ms, reset
        if (!connected) {
          disconnect().catch(() => {});
        }
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [wallet, connected, connecting, disconnect]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const handleButtonClick = useCallback(() => {
    if (connected) {
      setShowDropdown((prev) => !prev);
    } else {
      setModalVisible(true);
    }
  }, [connected, setModalVisible]);

  const handleDisconnect = useCallback(async () => {
    setShowDropdown(false);
    await disconnect();
  }, [disconnect]);

  const handleChangeWallet = useCallback(() => {
    setShowDropdown(false);
    disconnect().then(() => {
      setModalVisible(true);
    });
  }, [disconnect, setModalVisible]);

  const shortAddress = publicKey
    ? `${publicKey.toBase58().slice(0, 4)}...${publicKey.toBase58().slice(-4)}`
    : "";

  return (
    <header className="sticky top-0 z-40 backdrop-blur-xl bg-[rgba(5,10,24,0.8)] border-b border-[var(--color-border)]">
      <div className="flex items-center justify-between px-6 h-16">
        {/* Search */}
        <div className="relative w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-text-secondary)]" />
          <input
            type="text"
            placeholder="Search invoices, transactions..."
            className="input-field pl-10 py-2 text-sm"
          />
        </div>

        {/* Right side */}
        <div className="flex items-center gap-4">
          {/* User Profile / Auth */}
          <div className="flex items-center gap-3 pr-4 border-r border-[var(--color-border)]">
            <div className="text-right hidden sm:block">
              <p className="text-xs font-semibold text-[var(--color-text-primary)]">
                {session?.user?.email?.split('@')[0]}
              </p>
              <p className="text-[10px] text-[var(--color-text-secondary)]">
                Pro User
              </p>
            </div>
            <button
              onClick={() => {
                supabase.auth.signOut().then(() => window.location.href = '/auth/login');
              }}
              className="p-2 rounded-lg hover:bg-[rgba(239,68,68,0.1)] group transition-colors"
              title="Logout"
            >
              <LogOut className="w-5 h-5 text-[var(--color-text-secondary)] group-hover:text-[var(--color-error)]" />
            </button>
          </div>

          {/* Notifications */}
          <NotificationBell />

          {/* Custom Wallet Button */}
          <div className="relative" ref={dropdownRef}>
            <button
              onClick={handleButtonClick}
              className="wallet-connect-btn"
            >
              {connected && wallet ? (
                <>
                  {wallet.adapter.icon && (
                    <img
                      src={wallet.adapter.icon}
                      alt={wallet.adapter.name}
                      className="w-5 h-5 rounded"
                    />
                  )}
                  <span>{shortAddress}</span>
                  <ChevronDown className="w-3.5 h-3.5 opacity-60" />
                </>
              ) : connecting ? (
                <>
                  <span className="wallet-connect-spinner" />
                  <span>Connecting...</span>
                </>
              ) : (
                <>
                  <Wallet className="w-4 h-4" />
                  <span>Select Wallet</span>
                </>
              )}
            </button>

            {/* Dropdown for connected state */}
            {showDropdown && connected && (
              <div className="wallet-dropdown">
                <div className="wallet-dropdown-header">
                  {wallet?.adapter.icon && (
                    <img
                      src={wallet.adapter.icon}
                      alt=""
                      className="w-5 h-5 rounded"
                    />
                  )}
                  <div>
                    <p className="text-xs font-semibold text-[var(--color-text-primary)]">
                      {wallet?.adapter.name}
                    </p>
                    <p className="text-[10px] text-[var(--color-text-secondary)] font-mono">
                      {publicKey?.toBase58().slice(0, 8)}...{publicKey?.toBase58().slice(-6)}
                    </p>
                  </div>
                </div>
                <div className="wallet-dropdown-divider" />
                <button
                  onClick={handleChangeWallet}
                  className="wallet-dropdown-item"
                >
                  <Wallet className="w-4 h-4" />
                  Change Wallet
                </button>
                <button
                  onClick={handleDisconnect}
                  className="wallet-dropdown-item wallet-dropdown-danger"
                >
                  <Power className="w-4 h-4" />
                  Disconnect
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

