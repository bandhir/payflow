import { supabase } from "./supabase";

export interface VaultBalance {
  wallet_address: string;
  sol_balance: number;
  usdc_balance: number;
}

export const vaultDb = {
  /**
   * Fetch the current vault balances for a specific wallet
   */
  async getBalance(walletAddress: string): Promise<VaultBalance> {
    const { data, error } = await supabase
      .from("vault_balances")
      .select("*")
      .eq("wallet_address", walletAddress)
      .single();

    if (error || !data) {
      // If no record exists, return 0 balances
      return { wallet_address: walletAddress, sol_balance: 0, usdc_balance: 0 };
    }
    return data as VaultBalance;
  },

  /**
   * Upsert the new balance after a deposit or withdrawal
   */
  async updateBalance(walletAddress: string, solAmount: number, usdcAmount: number): Promise<void> {
    const { error } = await supabase
      .from("vault_balances")
      .upsert(
        {
          wallet_address: walletAddress,
          sol_balance: solAmount,
          usdc_balance: usdcAmount,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "wallet_address" }
      );

    if (error) throw error;
  },
};
