"use client";

import { useState, useRef, useEffect } from "react";
import { ChevronDown, Globe, Wifi, Monitor, Check } from "lucide-react";
import {
  useNetwork,
  NETWORKS,
  type NetworkId,
} from "@/providers/NetworkContext";

const NETWORK_ICONS: Record<NetworkId, React.ElementType> = {
  localhost: Monitor,
  devnet: Wifi,
  "mainnet-beta": Globe,
};

export function NetworkSelector() {
  const { network, networkId, setNetworkId } = useNetwork();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const Icon = NETWORK_ICONS[networkId];

  return (
    <div ref={ref} className="network-selector">
      {/* Trigger */}
      <button
        id="network-selector-trigger"
        onClick={() => setOpen((o) => !o)}
        className="network-trigger"
      >
        <div className="network-trigger-left">
          <div
            className="network-icon-wrap"
            style={{ background: `${network.color}18` }}
          >
            <Icon
              className="network-icon"
              style={{ color: network.color }}
            />
          </div>
          <div className="network-label-wrap">
            <span className="network-label-title">Network</span>
            <span
              className="network-label-name"
              style={{ color: network.color }}
            >
              {network.label}
            </span>
          </div>
        </div>

        <div className="network-trigger-right">
          <span
            className="network-dot"
            style={{ background: network.color }}
          />
          <ChevronDown
            className={`network-chevron ${open ? "network-chevron-open" : ""}`}
          />
        </div>
      </button>

      {/* Dropdown */}
      {open && (
        <div className="network-dropdown animate-fade-in">
          <p className="network-dropdown-heading">Select Network</p>

          {(Object.keys(NETWORKS) as NetworkId[]).map((id) => {
            const info = NETWORKS[id];
            const NetIcon = NETWORK_ICONS[id];
            const isActive = id === networkId;

            return (
              <button
                key={id}
                id={`network-option-${id}`}
                onClick={() => {
                  setNetworkId(id);
                  setOpen(false);
                }}
                className={`network-option ${isActive ? "network-option-active" : ""}`}
              >
                <div className="network-option-left">
                  <div
                    className="network-option-icon-wrap"
                    style={{ background: `${info.color}18` }}
                  >
                    <NetIcon
                      className="network-option-icon"
                      style={{ color: info.color }}
                    />
                  </div>
                  <div>
                    <span className="network-option-name">{info.label}</span>
                    <span className="network-option-url">
                      {info.rpcUrl.replace(/^https?:\/\//, "").slice(0, 30)}
                    </span>
                  </div>
                </div>

                {isActive && (
                  <Check
                    className="network-option-check"
                    style={{ color: info.color }}
                  />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
