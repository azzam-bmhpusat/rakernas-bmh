import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { CardLinkButton } from "@/components/rakernas/card-link-button";
import {
  albumSchema, albumToView, contactSchema, contentImageUrl,
  detectMateriFileMeta, dresscodeSchema, dresscodeToView, exploreSchema, exploreSettingsSchema, exploreToView,
  facilitySchema, facilitySettingsSchema, facilityToView, formatFileSizeId,
  formatTanggal, linkHostLabel, materiDownloadUrl, materiFileError, materiFileUrl,
  materiPreviewUrl, materiSchema, materiToView, notulaSchema, roomSchema, roomToKamar,
  type AlbumRow, type MateriRow, type RoomRow,
} from "@/lib/content/schema";
import { CONTENT_KINDS, rowToFormValues, toSnake } from "@/lib/content/admin-config";

const read = (...p: string[]) => fs.readFileSync(path.join(__dirname, "..", ...p), "utf-8");
afterEach(() => vi.unstubAllEnvs());

describe("konten dinamis: format & mapper", () => {
  it("format tanggal sama dengan teks dummy lama", () => {
    expect(formatTanggal("2027-02-15")).toBe("Senin, 15 Februari 2027");
    expect(formatTanggal("2027-02-17")).toBe("Rabu, 17 Februari 2027");
  });

  it("penghuni kamar diambil dari profil peserta beserta foto jika tersedia", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://test.supabase.co");
    const row: RoomRow = {
      id: 1, nomor: "301", lantai: 3, kapasitas: 2, urutan: 0,
      hotel_room_occupants: [
        { profile_id: "b", profiles: { nama: "Zaid", perwakilan_daerah: "Banten", avatar_url: null } },
        { profile_id: "a", profiles: { nama: "Ahmad", perwakilan_daerah: "Jawa Barat", avatar_url: "a/avatar?v=42" } },
      ],
    };
    expect(roomToKamar(row)).toEqual({
      nomor: "301", lantai: 3,
      penghuni: [
        { id: "a", nama: "Ahmad", wilayah: "Jawa Barat", avatarUrl: "https://test.supabase.co/storage/v1/object/public/avatars/a/avatar?v=42" },
        { id: "b", nama: "Zaid", wilayah: "Banten", avatarUrl: null },
      ],
    });
  });

  it("cover lokal dipakai apa adanya, objek storage jadi URL publik bucket konten atau konten-media", () => {
    expect(contentImageUrl("/galeri-fasilitas-hotel/gedung.jpg", "https://x.supabase.co")).toBe("/galeri-fasilitas-hotel/gedung.jpg");
    expect(contentImageUrl("galeri/a.jpg", "https://x.supabase.co/")).toBe("https://x.supabase.co/storage/v1/object/public/konten/galeri/a.jpg");
    expect(contentImageUrl("konten-media/surabaya/fasilitas/a.webp", "https://x.supabase.co/")).toBe(
      "https://x.supabase.co/storage/v1/object/public/konten-media/surabaya/fasilitas/a.webp",
    );
    const album: AlbumRow = {
      id: 1, judul: "A", tanggal: "2027-02-16", lokasi: "L", jumlah_foto: 3, cover_path: "/x.jpg",
      deskripsi: "d", drive_url: "https://drive.google.com/", urutan: 0,
    };
    expect(albumToView(album)).toMatchObject({ tanggal: "Selasa, 16 Februari 2027", jumlahFoto: 3, cover: "/x.jpg" });
  });
});

describe("konten dinamis: validasi input admin", () => {
  it("kamar: kapasitas 1–6, nomor wajib", () => {
    expect(roomSchema.safeParse({ nomor: "301", lantai: "3", kapasitas: "2", urutan: "0" }).success).toBe(true);
    expect(roomSchema.safeParse({ nomor: "", lantai: "3", kapasitas: "2" }).success).toBe(false);
    expect(roomSchema.safeParse({ nomor: "301", lantai: "3", kapasitas: "9" }).success).toBe(false);
  });

  it("album: link Drive harus HTTPS dan tanggal valid", () => {
    const base = { judul: "A", tanggal: "2027-02-15", lokasi: "L", jumlahFoto: "1", deskripsi: "", driveUrl: "https://drive.google.com/x" };
    expect(albumSchema.safeParse(base).success).toBe(true);
    expect(albumSchema.safeParse({ ...base, driveUrl: "http://drive.google.com" }).success).toBe(false);
    expect(albumSchema.safeParse({ ...base, tanggal: "15-02-2027" }).success).toBe(false);
  });

  it("link card boleh kosong (jadi null), bila diisi wajib HTTPS", () => {
    const base = { judul: "A", tanggal: "2027-02-15", lokasi: "L", jumlahFoto: "1", deskripsi: "" };
    expect(albumSchema.parse({ ...base, driveUrl: "  " }).driveUrl).toBeNull();
    expect(albumSchema.parse({ ...base, driveUrl: "https://example.com/x" }).driveUrl).toBe("https://example.com/x");
    expect(albumSchema.safeParse({ ...base, driveUrl: "http://example.com" }).success).toBe(false);
  });

  it("tombol card: aktif (link tab baru) bila ada URL, nonaktif bila kosong", () => {
    const on = renderToStaticMarkup(<CardLinkButton href="https://drive.google.com/abc" label="Unduh materi A">Unduh</CardLinkButton>);
    expect(on).toContain('<a href="https://drive.google.com/abc" target="_blank" rel="noopener noreferrer"');
    expect(on).not.toContain('disabled=""');
    const off = renderToStaticMarkup(<CardLinkButton href={null} label="Unduh materi A">Unduh</CardLinkButton>);
    expect(off).toContain("<button");
    expect(off).toContain('disabled=""');
  });

  it("materi: helper file, validasi upload vs lampiran link, dan mapper view", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://x.supabase.co");

    expect(detectMateriFileMeta("Paparan.PDF", "")).toEqual({
      ext: "pdf",
      format: "PDF",
      mime: "application/pdf",
    });
    expect(detectMateriFileMeta("Slide.ppt", "")).toEqual({
      ext: "ppt",
      format: "PPT",
      mime: "application/vnd.ms-powerpoint",
    });
    expect(detectMateriFileMeta("Deck.pptx", "application/octet-stream")).toEqual({
      ext: "pptx",
      format: "PPTX",
      mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    });
    expect(detectMateriFileMeta("malware.exe", "application/octet-stream")).toBeNull();

    expect(formatFileSizeId(512 * 1024)).toBe("512 KB");
    expect(formatFileSizeId(3.25 * 1024 * 1024)).toBe("3,3 MB");
    expect(materiFileError({ name: "slide.pptx", size: 2048, type: "" })).toBeNull();
    expect(materiFileError({ name: "doc.docx", size: 2048, type: "" })).toMatch(/PDF, PPT, atau PPTX/);
    expect(materiFileError({ name: "besar.pdf", size: 51 * 1024 * 1024, type: "application/pdf" })).toMatch(/50 MB/);

    expect(materiFileUrl("pusat/materi/abc.pdf", "https://x.supabase.co/")).toBe(
      "https://x.supabase.co/storage/v1/object/public/materi-presentasi/pusat/materi/abc.pdf",
    );
    expect(materiDownloadUrl("pusat/materi/abc.pdf", "Laporan 2026.pdf", "https://x.supabase.co")).toBe(
      "https://x.supabase.co/storage/v1/object/public/materi-presentasi/pusat/materi/abc.pdf?download=Laporan%202026.pdf",
    );
    expect(materiPreviewUrl("pusat/materi/abc.pdf", "PDF", "https://x.supabase.co")).toBe(
      "https://x.supabase.co/storage/v1/object/public/materi-presentasi/pusat/materi/abc.pdf",
    );
    expect(materiPreviewUrl("pusat/materi/abc.pptx", "PPTX", "https://x.supabase.co")).toBe(
      "https://view.officeapps.live.com/op/view.aspx?src=https%3A%2F%2Fx.supabase.co%2Fstorage%2Fv1%2Fobject%2Fpublic%2Fmateri-presentasi%2Fpusat%2Fmateri%2Fabc.pptx",
    );
    expect(linkHostLabel("https://www.canva.com/design/abc")).toBe("canva.com");

    const base = {
      judul: "Arah Strategis",
      pemateri: "Ketua Umum",
      jabatan: "Pusat",
      sesi: "Sesi 1",
      tanggal: "2026-12-08",
      waktu: "09.00",
      deskripsi: "",
    };

    const uploaded = materiSchema.parse({
      ...base,
      sourceType: "upload",
      filePath: "pusat/materi/file-1.pptx",
      fileName: "Arah Strategis.pptx",
      ukuran: "4,2 MB",
    });
    expect(uploaded).toMatchObject({
      sourceType: "upload",
      filePath: "pusat/materi/file-1.pptx",
      fileName: "Arah Strategis.pptx",
      format: "PPTX",
      ukuran: "4,2 MB",
      driveUrl: null,
    });
    expect(materiSchema.safeParse({ ...base, sourceType: "upload", filePath: "" }).success).toBe(false);
    expect(materiSchema.safeParse({ ...base, sourceType: "upload", filePath: "../secret.pdf" }).success).toBe(false);

    const linked = materiSchema.parse({
      ...base,
      sourceType: "link",
      driveUrl: "https://canva.com/design/123",
    });
    expect(linked).toMatchObject({
      sourceType: "link",
      filePath: null,
      fileName: null,
      format: "LINK",
      ukuran: "",
      driveUrl: "https://canva.com/design/123",
    });
    expect(materiSchema.safeParse({ ...base, sourceType: "link", driveUrl: "http://portal.bmh.or.id/doc" }).success).toBe(true);
    expect(materiSchema.safeParse({ ...base, sourceType: "link", driveUrl: "javascript:alert(1)" }).success).toBe(false);
    expect(materiSchema.safeParse({ ...base, sourceType: "link", driveUrl: "" }).success).toBe(false);

    const uploadRow: MateriRow = {
      id: 10,
      judul: "Slide 1",
      pemateri: "Ust. A",
      jabatan: "",
      sesi: "Sesi 1",
      tanggal: "2026-12-08",
      waktu: "08.00",
      format: "PDF",
      ukuran: "2,1 MB",
      deskripsi: "",
      source_type: "upload",
      file_path: "pusat/materi/10.pdf",
      file_name: "Slide 1.pdf",
      drive_url: null,
      urutan: 0,
    };
    expect(materiToView(uploadRow)).toMatchObject({
      id: 10,
      sourceType: "upload",
      format: "PDF",
      fileName: "Slide 1.pdf",
      fileUrl: "https://x.supabase.co/storage/v1/object/public/materi-presentasi/pusat/materi/10.pdf",
      downloadUrl: "https://x.supabase.co/storage/v1/object/public/materi-presentasi/pusat/materi/10.pdf?download=Slide%201.pdf",
    });

    const legacyLinkRow: MateriRow = {
      id: 1,
      judul: "Legacy",
      pemateri: "Ust. B",
      jabatan: "",
      sesi: "Sesi 2",
      tanggal: "2026-12-08",
      waktu: "10.00",
      format: "PPTX",
      ukuran: "5 MB",
      deskripsi: "",
      source_type: "link",
      file_path: null,
      file_name: null,
      drive_url: "https://docs.google.com/presentation/d/123",
      urutan: 1,
    };
    expect(materiToView(legacyLinkRow)).toMatchObject({
      id: 1,
      sourceType: "link",
      format: "PPTX",
      driveUrl: "https://docs.google.com/presentation/d/123",
      fileUrl: null,
    });
  });

  it("notula: sesi tema/pengisi/isi dari JSON", () => {
    const base = {
      judul: "J", tanggal: "2027-02-15", waktu: "09.00", tempat: "T", notulis: "N",
      jumlahPeserta: "10", status: "Final", driveUrl: "https://drive.google.com/",
    };
    const res = notulaSchema.parse({ ...base, sesi: JSON.stringify([{ tema: " Tema 1 ", pengisi: "Ust. A", isi: "Isi\nbaris" }]) });
    expect(res.sesi).toEqual([{ tema: "Tema 1", pengisi: "Ust. A", isi: "Isi\nbaris" }]);
    expect(notulaSchema.parse(base).sesi).toEqual([]);
    expect(notulaSchema.safeParse({ ...base, sesi: JSON.stringify([{ tema: "", pengisi: "A", isi: "" }]) }).success).toBe(false);
    expect(notulaSchema.safeParse({ ...base, sesi: "{rusak" }).success).toBe(false);
  });

  it("kontak: nomor 08… dinormalisasi ke 62…", () => {
    expect(contactSchema.parse({ nama: "Panitia", whatsapp: "0812-3456-7890" }).whatsapp).toBe("6281234567890");
  });

  it("nama field form = camelCase kolom DB", () => {
    expect(toSnake("jumlahPeserta")).toBe("jumlah_peserta");
    expect(rowToFormValues({ drive_url: "u", baris: ["a", "b"] })).toEqual({ driveUrl: "u", baris: "a\nb" });
    expect(rowToFormValues({ sesi: [{ tema: "T", pengisi: "P", isi: "" }] })).toEqual({ sesi: '[{"tema":"T","pengisi":"P","isi":""}]' });
    expect(Object.keys(CONTENT_KINDS)).toEqual([
      "room", "info", "album", "materi", "notula", "highlight", "dresscode", "facility", "explore",
    ]);
  });

  it("dress code, fasilitas, dan jelajah sekitar: validasi & mapper", () => {
    expect(dresscodeSchema.safeParse({ dayLabel: "Hari 1", description: "Batik + Songkok", urutan: "1" }).success).toBe(true);
    expect(dresscodeSchema.safeParse({ dayLabel: "", description: "X" }).success).toBe(false);
    expect(
      dresscodeToView({ id: 1, day_label: "Hari 1", description: "Batik", image_path: "/dresscode/1.png", urutan: 1 }),
    ).toEqual({
      src: "/dresscode/1.png",
      alt: "Dress code Hari 1: Batik",
      day: "Hari 1",
      desc: "Batik",
    });

    expect(facilitySchema.safeParse({ caption: "Gedung Utama", description: "", credit: "", urutan: "1" }).success).toBe(true);
    expect(facilitySettingsSchema.safeParse({ facilityTitle: "Fasilitas Villa" }).success).toBe(true);
    expect(facilitySettingsSchema.safeParse({ facilityTitle: "   " }).success).toBe(false);
    expect(
      facilityToView({ id: 1, caption: "Aula", description: "Luas", image_path: "fasilitas/a.jpg", credit: "", urutan: 1 }),
    ).toMatchObject({ caption: "Aula", description: "Luas" });

    const exp = exploreSchema.parse({
      caption: "M Bloc Space",
      description: "Ruang kreatif",
      mapsQuery: "M Bloc Jakarta",
      highlights: "  Kafe \n\n Galeri seni \r\n Panggung musik ",
      credit: "",
      urutan: "1",
    });
    expect(exp.highlights).toEqual(["Kafe", "Galeri seni", "Panggung musik"]);
    expect(exploreSettingsSchema.parse({ exploreTitle: "Sekitar Venue", exploreSubtitle: "Surabaya", showJamRamai: false })).toEqual({
      exploreTitle: "Sekitar Venue",
      exploreSubtitle: "Surabaya",
      showJamRamai: false,
    });
    expect(
      exploreToView({
        id: 2,
        caption: "Taman Kota",
        description: "",
        image_path: "/explore/taman.jpg",
        maps_query: "Taman Kota",
        highlights: ["Gratis"],
        credit: "Panitia",
        urutan: 2,
      }),
    ).toEqual({
      src: "/explore/taman.jpg",
      caption: "Taman Kota",
      mapsQuery: "Taman Kota",
      highlights: ["Gratis"],
      credit: "Panitia",
    });
  });
});

describe("konten dinamis: wiring", () => {
  it("halaman publik tidak lagi memakai data dummy", () => {
    for (const f of ["hotel-info", "galeri-kegiatan", "materi-presentasi", "notula-rapat", "daftar-kamar"]) {
      expect(read("components", "rakernas", `${f}.tsx`)).not.toMatch(/-dummy"/);
    }
    expect(fs.existsSync(path.join(__dirname, "..", "lib", "hotel-dummy.ts"))).toBe(false);
  });

  it("sidebar punya grup Kelola Konten dan Kelola Publikasi dengan seluruh halaman", () => {
    const sidebar = read("components", "admin", "app-sidebar.tsx");
    expect(sidebar).toContain('label: "Kelola Konten"');
    expect(sidebar).toContain('label: "Kelola Publikasi"');
    for (const href of ["rundown", "dress-code", "fasilitas", "foto-galeri", "materi-presentasi", "notula-rapat"]) {
      expect(sidebar).toContain(`href: "/kelola-konten/${href}"`);
    }
    expect(sidebar).toContain('const HOTEL_HREF = "/kelola-konten/kamar-hotel"');
  });

  it("server action konten mensyaratkan admin dan membersihkan cache", () => {
    const actions = read("app", "(admin)", "kelola-konten", "actions.ts");
    expect(actions.match(/const ctx = await getAdminContext\(\);\s*\n\s*if \(!ctx\) return DENIED;/g)?.length).toBe(7);
    expect(actions).toContain("updateTag(contentTag(");
    expect(actions).toContain('.neq("role", "user")');
  });

  it("migrasi: penghuni hanya peserta, unik per peserta, tulis hanya admin", () => {
    const sql = read("supabase", "migrations", "0022_content_tables.sql");
    expect(sql).toContain("profile_id uuid not null unique references public.profiles(id)");
    expect(sql).toContain("Penghuni kamar harus ber-role peserta");
    expect(sql).toContain("public.is_admin()");
  });

  it("halaman notula baru & edit memakai lebar penuh dan dialog materi/album memakai grid lebar", () => {
    expect(CONTENT_KINDS.album.wideDialog).toBe(true);
    expect(CONTENT_KINDS.album.fields.every((f) => typeof f.colSpan === "number")).toBe(true);
    expect(CONTENT_KINDS.album.fields.reduce((sum, f) => sum + (f.colSpan ?? 0), 0)).toBe(36);

    expect(CONTENT_KINDS.materi.wideDialog).toBe(true);
    expect(CONTENT_KINDS.materi.fields.every((f) => typeof f.colSpan === "number")).toBe(true);
    expect(CONTENT_KINDS.materi.fields.reduce((sum, f) => sum + (f.colSpan ?? 0), 0)).toBe(48);

    const notulaForm = read("components", "admin", "notula-form.tsx");
    expect(notulaForm).not.toContain("max-w-4xl");
    expect(notulaForm).toContain("min-w-0 w-full");

    const editNotulaPage = read("app", "(admin)", "kelola-konten", "notula-rapat", "[id]", "edit", "page.tsx");
    expect(editNotulaPage).not.toContain("max-w-4xl");

    const contentManager = read("components", "admin", "content-manager.tsx");
    expect(contentManager).toContain("sm:max-w-3xl");
    expect(contentManager).toContain("lg:max-w-4xl");
    expect(contentManager).toContain("md:grid-cols-12");
  });
});
