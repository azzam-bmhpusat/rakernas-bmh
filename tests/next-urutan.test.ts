import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { nextUrutan } from "@/lib/content/next-urutan";

function fakeDb(max: number | null, calls: string[] = []) {
  const q: Record<string, unknown> = {};
  q.select = () => q;
  q.eq = (k: string, v: unknown) => { calls.push(`${k}=${String(v)}`); return q; };
  q.order = () => q;
  q.limit = () => q;
  q.maybeSingle = async () => ({ data: max === null ? null : { urutan: max } });
  return { from: () => q } as unknown as SupabaseClient;
}

describe("nextUrutan", () => {
  it("mulai dari 1 bila belum ada data", async () => {
    expect(await nextUrutan(fakeDb(null), "t", "tenant")).toBe(1);
  });
  it("max + 1 dan menerapkan scope", async () => {
    const calls: string[] = [];
    expect(await nextUrutan(fakeDb(4, calls), "t", "tenant", { day_id: 7 })).toBe(5);
    expect(calls).toEqual(["tenant_id=tenant", "day_id=7"]);
  });
});
