import { supabase } from "@/lib/supabase";
import { Connection, PublicKey, LAMPORTS_PER_SOL } from "@solana/web3.js";

export async function syncTransactions(publicKey: PublicKey, userId: string, connection: Connection) {
  try {
    console.log("Syncing transactions for", publicKey.toBase58());
    
    // 1. Get recent signatures from blockchain
    const signatures = await connection.getSignaturesForAddress(publicKey, { limit: 10 });
    if (signatures.length === 0) return;

    // 2. Get existing signatures from Supabase to avoid duplicates
    const { data: existingTxs } = await supabase
      .from('transactions')
      .select('signature')
      .eq('user_id', userId);
    
    const existingSigs = new Set(existingTxs?.map(tx => tx.signature) || []);
    
    // 3. Filter for new signatures
    const newSignatures = signatures.filter(s => !existingSigs.has(s.signature));
    if (newSignatures.length === 0) return;

    console.log(`Found ${newSignatures.length} new transactions on-chain. Syncing...`);

    // 4. Fetch and parse new transactions
    const sigStrings = newSignatures.map(s => s.signature);
    const parsedTxs = await connection.getParsedTransactions(sigStrings, { maxSupportedTransactionVersion: 0 });

    const txsToInsert = parsedTxs.map((tx, idx) => {
      if (!tx || !tx.meta) return null;
      
      const sigInfo = newSignatures[idx];
      const accountIndex = tx.transaction.message.accountKeys.findIndex(k => k.pubkey.equals(publicKey));
      
      if (accountIndex === -1) return null;

      const preBalance = tx.meta.preBalances[accountIndex];
      const postBalance = tx.meta.postBalances[accountIndex];
      const amount = (postBalance - preBalance) / LAMPORTS_PER_SOL;
      
      // We only care about actual value transfers, not just rent collection (tiny amounts)
      if (Math.abs(amount) < 0.000001) return null;

      return {
        user_id: userId,
        type: amount > 0 ? 'received' : 'sent',
        amount: Math.abs(amount),
        token: 'SOL',
        status: 'confirmed',
        signature: sigInfo.signature,
        created_at: sigInfo.blockTime ? new Date(sigInfo.blockTime * 1000).toISOString() : new Date().toISOString(),
      };
    }).filter(Boolean);

    if (txsToInsert.length > 0) {
      const { error } = await supabase.from('transactions').insert(txsToInsert);
      if (error) console.error("Error inserting synced transactions:", error);
      else console.log(`Successfully synced ${txsToInsert.length} transactions.`);
    }
  } catch (err) {
    console.error("Sync failed:", err);
  }
}
