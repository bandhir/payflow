import { supabase } from "./supabase";

export interface DBInvoice {
  id?: string; // uuid
  invoice_id: string; // e.g. INV-1234
  creator_email: string | null;
  payment_address: string;
  client_name: string;
  client_address: string;
  client_email: string | null;
  amount: number;
  memo: string;
  due_date: string;
  status: "pending" | "escrowed" | "released" | "cancelled";
  created_at?: string;
  paid_at?: string | null;
  tx_signature?: string | null;
}

export const invoicesDb = {
  /**
   * Fetch invoices where the user is either the creator OR the client.
   */
  async getInvoicesForUser(email: string | undefined, walletAddress: string | undefined): Promise<DBInvoice[]> {
    let query = supabase.from("invoices").select("*").order("created_at", { ascending: false });

    // Build the OR logic: show if creator, or if client email/wallet matches
    const conditions = [];
    if (email) {
      conditions.push(`creator_email.eq.${email}`);
      conditions.push(`client_email.eq.${email}`);
    }
    if (walletAddress) {
      conditions.push(`client_address.eq.${walletAddress}`);
      conditions.push(`payment_address.eq.${walletAddress}`);
    }

    if (conditions.length > 0) {
      query = query.or(conditions.join(","));
    }

    const { data, error } = await query;
    if (error) {
      console.error("Supabase fetch error:", error);
      return [];
    }
    return data as DBInvoice[];
  },

  /**
   * Create a new invoice in Supabase
   */
  async createInvoice(invoice: DBInvoice) {
    const { data, error } = await supabase.from("invoices").insert([invoice]).select().single();
    if (error) throw error;
    return data;
  },

  /**
   * Update invoice status
   */
  async updateStatus(
    invoiceId: string,
    status: DBInvoice["status"],
    paymentDetails?: { tx_signature: string; paid_at: string }
  ) {
    const updates: Partial<DBInvoice> = { status };
    if (paymentDetails) {
      updates.tx_signature = paymentDetails.tx_signature;
      updates.paid_at = paymentDetails.paid_at;
    }

    const { error } = await supabase.from("invoices").update(updates).eq("invoice_id", invoiceId);
    if (error) throw error;
  },

  /**
   * Delete an invoice
   */
  async deleteInvoice(invoiceId: string) {
    const { error } = await supabase.from("invoices").delete().eq("invoice_id", invoiceId);
    if (error) throw error;
  },
};
