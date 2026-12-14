import type { SupabaseClient } from "@supabase/supabase-js";

/** Urutan tampil otomatis: item baru diletakkan di bawah item yang sudah ada (yang pertama dibuat tampil paling atas). */
export async function nextUrutan(
  db: SupabaseClient,
  table: string,
  tenantId: string,
  scope: Record<string, string | number> = {},
): Promise<number> {
  let q = db.from(table).select("urutan").eq("tenant_id", tenantId);
  for (const [k, v] of Object.entries(scope)) q = q.eq(k, v);
  const { data } = await q.order("urutan", { ascending: false }).limit(1).maybeSingle();
  return ((data as { urutan: number } | null)?.urutan ?? 0) + 1;
}
