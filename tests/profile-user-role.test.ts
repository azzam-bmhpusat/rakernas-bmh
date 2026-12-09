import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FOOTER_DATA } from "@/content/rakernas";

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  role: "user" as string | null,
  /** Kolom profil tambahan (mis. profil lengkap). */
  row: {} as Record<string, string>,
  update: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: mocks.getUser } }),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({ maybeSingle: async () => ({ data: mocks.role ? { role: mocks.role, ...mocks.row } : null, error: null }) }),
      }),
      update: (fields: unknown) => {
        mocks.update(fields);
        return { eq: async () => ({ error: null }) };
      },
    }),
  }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { updateProfile } from "@/app/(site)/profile/actions";

/** Isian profil lengkap yang valid (lolos selfProfileSchema). */
function validForm() {
  const data = new FormData();
  data.set("nama", "Budi Santoso");
  data.set("perwakilan_daerah", "Jawa Timur");
  data.set("jabatan", "Kepala Cabang");
  data.set("ukuran_baju", "L");
  data.set("no_whatsapp", "081234567890");
  data.set("rencana_kedatangan", "2026-12-07T10:00");
  data.set("keterangan_kehadiran", "offline");
  return data;
}

const read = (file: string) => fs.readFileSync(path.join(__dirname, "..", file), "utf-8");

describe("role user tidak bisa mengisi profil peserta", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.row = {};
    mocks.getUser.mockResolvedValue({ data: { user: { id: "u1" } } });
  });

  it("updateProfile menolak role user tanpa mengubah data", async () => {
    mocks.role = "user";
    const res = await updateProfile(null, validForm());
    expect(res.success).toBe(false);
    expect(res.error).toMatch(/belum terdaftar sebagai peserta/);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("peserta tetap bisa menyimpan profil", async () => {
    mocks.role = "peserta";
    const res = await updateProfile(null, validForm());
    expect(res).toMatchObject({ success: true });
    expect(mocks.update).toHaveBeenCalledOnce();
  });
});

describe("profil peserta yang sudah lengkap tetap bisa diedit (kecuali email)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getUser.mockResolvedValue({ data: { user: { id: "u1" } } });
  });

  beforeEach(() => {
    mocks.role = "peserta";
    mocks.row = {
      nama: "Budi",
      perwakilan_daerah: "Jawa Timur",
      jabatan: "Kepala",
      ukuran_baju: "L",
      no_whatsapp: "081234567890",
      rencana_kedatangan: "2026-12-07T03:00:00.000Z",
      keterangan_kehadiran: "offline",
    };
  });

  it("peserta dengan profil lengkap bisa mengubah semua field termasuk jabatan", async () => {
    const data = validForm();
    data.set("email", "lain@bmh.or.id");
    const res = await updateProfile(null, data);
    expect(res).toMatchObject({ success: true, message: "Profil berhasil disimpan." });
    const saved = mocks.update.mock.calls[0]?.[0];
    expect(saved).toMatchObject({
      nama: "Budi Santoso",
      perwakilan_daerah: "Jawa Timur",
      jabatan: "Kepala Cabang",
      ukuran_baju: "L",
      keterangan_kehadiran: "offline",
      rencana_kedatangan: "2026-12-07T03:00:00.000Z",
    });
    expect(saved).not.toHaveProperty("email");
  });

  it("peserta online dengan profil lengkap tetap bisa menyimpan", async () => {
    mocks.row = { ...mocks.row, keterangan_kehadiran: "online", ukuran_baju: "", rencana_kedatangan: "" };
    const data = validForm();
    data.set("keterangan_kehadiran", "online");
    const res = await updateProfile(null, data);
    expect(res).toMatchObject({ success: true });
    expect(mocks.update).toHaveBeenCalledOnce();
  });

  it("field rencana kedatangan hanya dirender saat Offline dipilih", () => {
    const form = read("components/profile/profile-form.tsx");
    expect(form).toMatch(/const arrivalField = mode === "offline" && \([\s\S]*?id="rencana_kedatangan"/);
    expect(form).toContain("{arrivalField}");
    expect(form.match(/id="rencana_kedatangan"/g)).toHaveLength(2); // IconField + input, hanya di blok offline
  });

  it("form profil tidak punya mode terkunci; jabatan dapat diedit di /profile", () => {
    const form = read("components/profile/profile-form.tsx");
    expect(form).toContain("const off = isPending;");
    expect(form).toContain("export function ProfileForm({ initial }: { initial: ProfileInitial })");
    expect(form).toMatch(/profileEmail=\{initial\.email\}[^/]*jabatanEditable/);
  });

  it("/kedatangan-peserta punya tombol Ubah Rencana Kedatangan ke field profil", () => {
    const page = read("components/rakernas/kedatangan-peserta.tsx");
    expect(page).toContain('href="/profile#rencana_kedatangan"');
    expect(page).toContain("Ubah Rencana Kedatangan");
  });
});

describe("tampilan untuk role user", () => {
  it("/profile menampilkan ajakan menghubungi panitia, bukan form", () => {
    const page = read("components/profile/profile-content.tsx");
    expect(page).toMatch(/isApplicant \? \(\s*<ApplyParticipantCard \/>/);
    expect(page).toContain("FOOTER_DATA.committee");
    expect(page).toContain("Masuk dengan akun email BMH untuk akses halaman.");
    expect(page).not.toContain("Ajukan Menjadi Peserta");
    expect(page).toContain("action={logoutUser}");
    expect(FOOTER_DATA.committee.phone).toBe("089517795206");
    expect(FOOTER_DATA.committee.url).toBe("https://wa.me/6289517795206");
  });

  it("ProfileGate mengarahkan role user ke halaman /khusus-peserta", () => {
    const gate = read("components/rakernas/profile-gate.tsx");
    expect(gate).toContain('if (status === "not_participant") redirect("/khusus-peserta");');
    const access = read("lib/auth/member-access.ts");
    expect(access).toContain('if (role === "user") return { user, isAdmin, status: "not_participant", profile };');
    const page = read("app/(site)/khusus-peserta/page.tsx");
    expect(page).toContain("Khusus Peserta Rakernas 2027");
    const card = read("components/auth/participant-access-card.tsx");
    expect(card).toContain("Masuk dengan akun BMH (@bmh.or.id)");
    expect(page).not.toContain("Silakan ajukan diri Anda");
    expect(card).toContain("action={logoutUser}");
    // Peserta tidak lagi diblokir karena profil belum lengkap.
    expect(gate).not.toContain("incomplete");
    expect(access).not.toContain("isProfileComplete");
  });
});
