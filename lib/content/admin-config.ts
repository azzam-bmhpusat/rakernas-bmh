/** Konfigurasi form CRUD "Kelola Konten" (client-safe). Nama field = camelCase dari kolom DB. */

export type ContentKind =
  | "room"
  | "info"
  | "album"
  | "materi"
  | "notula"
  | "highlight"
  | "dresscode"
  | "facility"
  | "explore";

export type FieldColSpan = 2 | 3 | 4 | 5 | 6 | 8 | 9 | 12;

export type FieldType = "text" | "textarea" | "number" | "date" | "url" | "lines" | "select" | "image" | "sesi";
export type FieldConfig = {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: readonly string[];
  placeholder?: string;
  hint?: string;
  colSpan?: FieldColSpan;
  rows?: number;
};

export type KindConfig = {
  title: string;
  singular: string;
  wideDialog?: boolean;
  /** Kolom ringkas di tabel admin. type "image": nilai = cover_path, tampil sebagai thumbnail. */
  columns: { name: string; label: string; type?: "image" }[];
  fields: FieldConfig[];
};

const urutan: FieldConfig = { name: "urutan", label: "Urutan tampil", type: "number", hint: "Angka kecil tampil lebih dulu." };

export const CONTENT_KINDS: Record<ContentKind, KindConfig> = {
  room: {
    title: "Kamar",
    singular: "kamar",
    columns: [{ name: "nomor", label: "Nomor" }, { name: "lantai", label: "Lantai" }, { name: "kapasitas", label: "Kapasitas" }],
    fields: [
      { name: "nomor", label: "Nomor kamar", type: "text", required: true, placeholder: "301" },
      { name: "lantai", label: "Lantai", type: "number", required: true },
      { name: "kapasitas", label: "Kapasitas penghuni", type: "number", required: true },
      urutan,
    ],
  },
  info: {
    title: "Info & Ketentuan",
    singular: "info",
    columns: [{ name: "judul", label: "Judul" }, { name: "isi", label: "Isi" }],
    fields: [
      { name: "judul", label: "Judul", type: "text", required: true },
      { name: "isi", label: "Isi", type: "textarea", required: true },
      urutan,
    ],
  },
  album: {
    title: "Album Foto",
    singular: "album",
    wideDialog: true,
    columns: [{ name: "coverPath", label: "Sampul", type: "image" }, { name: "judul", label: "Judul" },{ name: "tanggal", label: "Tanggal" }, { name: "lokasi", label: "Lokasi" }, { name: "jumlahFoto", label: "Foto" }],
    fields: [
      { name: "judul", label: "Judul album", type: "text", required: true, colSpan: 6 },
      { name: "tanggal", label: "Tanggal", type: "date", required: true, colSpan: 3 },
      { name: "jumlahFoto", label: "Jumlah foto", type: "number", required: true, colSpan: 3 },
      { name: "lokasi", label: "Lokasi", type: "text", required: true, colSpan: 6 },
      { name: "cover", label: "Foto sampul", type: "image", colSpan: 6, hint: "Semua format gambar, termasuk HEIC dari iPhone. Foto besar otomatis diperkecil. Kosongkan saat edit untuk memakai sampul lama." },
      { name: "deskripsi", label: "Deskripsi", type: "textarea", colSpan: 5, rows: 2 },
      { name: "driveUrl", label: "Link (Google Drive atau lainnya)", type: "url", colSpan: 5, placeholder: "https://drive.google.com/…", hint: "Kosongkan bila belum ada; tombol di halaman publik nonaktif." },
      { ...urutan, colSpan: 2 },
    ],
  },
  materi: {
    title: "Materi Presentasi",
    singular: "materi",
    wideDialog: true,
    columns: [{ name: "judul", label: "Judul" }, { name: "pemateri", label: "Pemateri" }, { name: "sesi", label: "Sesi" }, { name: "tanggal", label: "Tanggal" }],
    fields: [
      { name: "judul", label: "Judul materi", type: "text", required: true, colSpan: 8 },
      { name: "sesi", label: "Sesi", type: "text", required: true, colSpan: 4 },
      { name: "pemateri", label: "Pemateri", type: "text", required: true, colSpan: 6 },
      { name: "jabatan", label: "Jabatan / instansi", type: "text", colSpan: 6 },
      { name: "tanggal", label: "Tanggal", type: "date", required: true, colSpan: 3 },
      { name: "waktu", label: "Jam mulai", type: "text", placeholder: "08.30", colSpan: 3 },
      { name: "format", label: "Format", type: "select", options: ["PDF", "PPTX"], required: true, colSpan: 3 },
      { name: "ukuran", label: "Ukuran file", type: "text", placeholder: "3,2 MB", colSpan: 3 },
      { name: "deskripsi", label: "Deskripsi", type: "textarea", colSpan: 5, rows: 2 },
      { name: "driveUrl", label: "Link (Google Drive atau lainnya)", type: "url", colSpan: 5, placeholder: "https://drive.google.com/…", hint: "Kosongkan bila belum ada; tombol di halaman publik nonaktif." },
      { ...urutan, colSpan: 2 },
    ],
  },
  notula: {
    title: "Notula Rapat",
    singular: "notula",
    columns: [{ name: "judul", label: "Judul" }, { name: "tanggal", label: "Tanggal" }, { name: "tempat", label: "Tempat" }, { name: "status", label: "Status" }],
    fields: [
      { name: "judul", label: "Judul rapat", type: "text", required: true },
      { name: "tanggal", label: "Tanggal", type: "date", required: true },
      { name: "waktu", label: "Waktu", type: "text", required: true, placeholder: "09.00–12.00 WIB" },
      { name: "tempat", label: "Tempat", type: "text", required: true },
      { name: "notulis", label: "Notulis", type: "text", required: true },
      { name: "jumlahPeserta", label: "Jumlah peserta", type: "number", required: true },
      { name: "sesi", label: "Narasumber", type: "sesi", hint: "Isi tema, nama narasumber, dan isi. Klik \"Tambah narasumber\" untuk menambah." },
      { name: "status", label: "Status", type: "select", options: ["Final", "Draf"], required: true },
      { name: "driveUrl", label: "Link (Google Drive atau lainnya)", type: "url", placeholder: "https://drive.google.com/…", hint: "Kosongkan bila belum ada; tombol di halaman publik nonaktif." },
      urutan,
    ],
  },
  highlight: {
    title: "Keputusan Kunci",
    singular: "poin keputusan kunci",
    columns: [{ name: "nilai", label: "Nilai" }, { name: "label", label: "Keterangan" }, { name: "urutan", label: "Urutan" }],
    fields: [
      { name: "nilai", label: "Nilai", type: "text", required: true, placeholder: "18%", hint: "Angka singkat yang ditonjolkan, maks. 20 karakter." },
      { name: "label", label: "Keterangan", type: "text", required: true, placeholder: "Kenaikan target penghimpunan 2027" },
      urutan,
    ],
  },
  dresscode: {
    title: "Dress Code",
    singular: "dress code",
    columns: [{ name: "imagePath", label: "Foto", type: "image" }, { name: "dayLabel", label: "Hari / Judul" }, { name: "description", label: "Deskripsi" }, { name: "urutan", label: "Urutan" }],
    fields: [
      { name: "dayLabel", label: "Hari / Judul", type: "text", required: true, placeholder: "Hari Pertama" },
      { name: "description", label: "Deskripsi busana", type: "textarea", required: true, placeholder: "Kemeja lengan panjang + Jas + Songkok Nasional." },
      { name: "image", label: "Foto busana", type: "image", required: true, hint: "Format JPG, PNG, WebP, atau HEIC. Kosongkan saat edit untuk mempertahankan foto lama." },
      urutan,
    ],
  },
  facility: {
    title: "Fasilitas",
    singular: "fasilitas",
    columns: [{ name: "imagePath", label: "Foto", type: "image" }, { name: "caption", label: "Nama" }, { name: "urutan", label: "Urutan" }],
    fields: [
      { name: "caption", label: "Nama fasilitas", type: "text", required: true, placeholder: "Ruang Acara" },
      { name: "description", label: "Keterangan singkat", type: "textarea", placeholder: "Opsional, tampil saat foto diperbesar." },
      { name: "image", label: "Foto fasilitas (rasio potret 3:4)", type: "image", required: true, hint: "Format JPG, PNG, WebP, atau HEIC. Kosongkan saat edit untuk mempertahankan foto lama." },
      { name: "credit", label: "Kredit foto (opsional)", type: "text", placeholder: "Contoh: Dok. Panitia" },
      urutan,
    ],
  },
  explore: {
    title: "Tempat Jelajah Sekitar",
    singular: "tempat jelajah",
    columns: [{ name: "imagePath", label: "Foto", type: "image" }, { name: "caption", label: "Nama tempat" }, { name: "mapsQuery", label: "Peta" }, { name: "urutan", label: "Urutan" }],
    fields: [
      { name: "caption", label: "Nama tempat", type: "text", required: true, placeholder: "M Bloc Space" },
      { name: "description", label: "Deskripsi tempat", type: "textarea", placeholder: "Penjelasan singkat mengenai daya tarik lokasi ini." },
      { name: "image", label: "Foto tempat (rasio lanskap 4:3)", type: "image", required: true, hint: "Format JPG, PNG, WebP, atau HEIC. Kosongkan saat edit untuk mempertahankan foto lama." },
      { name: "highlights", label: "Poin 'Ada apa di sini'", type: "lines", placeholder: "Panggung musik & seni\nKafe & restoran\nGaleri seni", hint: "Satu poin per baris (maks. 20 poin)." },
      { name: "mapsQuery", label: "Kata kunci pencarian Google Maps", type: "text", placeholder: "M Bloc Space, Jl. Panglima Polim, Jakarta Selatan", hint: "Digunakan untuk tombol 'Lihat Lokasi di Google Maps'." },
      { name: "credit", label: "Kredit foto (opsional)", type: "text", placeholder: "Foto: Wikimedia Commons" },
      urutan,
    ],
  },
};

export const toSnake = (s: string) => s.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
export const toCamel = (s: string) => s.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());

/** Baris DB (snake_case) -> nilai form (camelCase, string). Array objek (jsonb) -> JSON. */
export function rowToFormValues(row: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(row)) {
    out[toCamel(k)] = Array.isArray(v)
      ? v.some((x) => x !== null && typeof x === "object") ? JSON.stringify(v) : v.join("\n")
      : v == null ? "" : String(v);
  }
  return out;
}
