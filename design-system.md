# Design System — Rakernas BMH

> **Single Source of Truth** untuk seluruh antarmuka web **Rakernas BMH** (`Public Site`, `Publikasi`, `Form & Profil Peserta`, `Absen QR`, `Panel Admin`, dan `Display / Verifikasi QR`).
> Seluruh token warna, tipografi, radius, dan tema didefinisikan secara terpusat di [app/globals.css](./app/globals.css) dan dipasangkan dengan komponen **shadcn/ui** preset `base-nova` (`@base-ui/react` + Tailwind CSS v4 + `lucide-react`) di [components/ui/](./components/ui/).

---

## 1. Prinsip Desain & Arsitektur Permukaan

| Konteks | Rute Utama | Karakteristik Tampilan |
| --- | --- | --- |
| **Public Site & Publikasi** | `/`, `/[daerah]`, `/materi`, `/notula`, `/galeri`, `/kamar`, `/peraturan-acara`, `/kebijakan-privasi` | Latar putih & `bg-surface`, hero/kartu aksen hijau tua & gradasi hijau malam, navbar kapsul kaca buram (`floating-capsule-nav`), tombol pill penuh untuk CTA utama. |
| **Peserta, Login & Form** | `/login`, `/form`, `/[daerah]/form`, `/profile` | Latar `.page-bg`, kartu terpusat `rounded-3xl`, input nyaman di layar sentuh (`h-11` / `h-12`, font `≥ 16px` di mobile untuk mencegah zoom iOS). |
| **Absen QR Mobile** | `/absen`, `/absen/selesai` | Alur cepat 1 layar: pemilihan sesi, pencarian tamu/daerah dengan Combobox, tombol konfirmasi besar (`h-12`), status feedback instan. |
| **Panel Admin** | `/dashboard`, `/peserta`, `/sesi`, `/rekap`, `/konten`, `/kamar` (admin), `/daerah`, `/pengaturan` | Sidebar gelap permanen (`--sidebar`), area kerja terang `bg-surface` & kartu putih `border-line`, kontrol padat yang rapi (`h-10` di toolbar/filter, `h-11` di form/dialog). |
| **Videotron & Verifikasi QR** | `/display`, `/admin/verifikasi-qr` | Tema gelap kontras tinggi (`.display-theme` & `.display-bg` atau dark board verifikasi), angka `tabular-nums`, tanpa scrollbar mengganggu. |

### Aturan Dasar
1. **Satu sumber kebenaran warna**: Jangan menambahkan nilai hex baru di komponen bila tersedia token semantik CSS (`bg-surface`, `text-ink`, `text-ink-muted`, `border-line`, `text-primary`, `bg-gold-50`, `text-brand-gold-text`, `text-brand-green-text`, `bg-green-100`).
2. **Wajib gunakan primitif `components/ui/*`**: Semua tombol aksi (`Button`), dropdown (`Select`, `DropdownMenu`), kolom input (`Input`, `InputGroup`, `PasswordInput`, `Textarea`), dialog/sheet (`Dialog`, `Drawer`, `Sheet`), label/badge/tabel (`Badge`, `Card`, `Table`, `Tabs`) wajib memakai komponen dari `components/ui/`. Hindari `<select>` atau `<input>` mentah di komponen fitur.
3. **Pola Base UI (`base-nova`)**: Proyek memakai `@base-ui/react` alih-alih Radix. Gunakan prop `render={<Link ... />}` / `render={<Button ... />}` (bukan `asChild`), dan pastikan `nativeButton={false}` saat merender elemen non-button di `Button`.

---

## 2. Sistem Warna & Token ([app/globals.css](./app/globals.css))

### 2.1 Tiga Warna Sumber Merek + Status
Semua turunan dihitung otomatis memakai `color-mix(in oklab, ...)`:

| Token Dasar | Hex | Peran | Aturan Kontras |
| --- | --- | --- | --- |
| `--brand-green` | `#39BA87` | Aksen aktif, grafik, ikon tema gelap, indikator online | **Jangan** dipakai sebagai teks di latar putih (`2.5:1`). Aman di latar gelap (`5.4:1`). |
| `--brand-gold` | `#FEB738` | Aksen utama tombol/ikon sekunder, highlight CTA | **Jangan** dipakai sebagai teks di latar putih (`1.7:1`). Selalu pasangkan dengan teks gelap (`--brand-green-night`). |
| `--brand-green-deep` | `#095046` | `--primary` (tombol utama, heading primer, tautan, header gelap) | Teks `#FFFFFF` di atasnya mencapai `9.3:1` (AAA). |
| `--danger` | `#D14343` | `--destructive` (aksi hapus, validasi error, status ditolak) | Selalu beri latar tint lembut (`bg-danger/10`) atau teks putih di tombol solid. |

### 2.2 Token Semantik & Skala Netral

| Class / Token Tailwind | Definisi / Turunan | Penggunaan Standar |
| --- | --- | --- |
| `bg-background` / `text-foreground` | `#FFFFFF` / `--ink` (terang), `--brand-green-night` / terang (`.display-theme`) | Latar halaman & teks isi utama |
| `bg-surface` / `bg-muted` | `color-mix(in oklab, #095046 5%, white)` | Latar bagian selang-seling, kotak isian tenang, strip info |
| `border-line` / `border-border` | `color-mix(in oklab, #095046 14%, white)` | Garis tepi standar kartu, tabel, input, dan pemisah |
| `text-ink` | `color-mix(in oklab, #095046 72%, black)` | Teks isi paragraf, judul sekunder, label form |
| `text-ink-muted` / `text-muted-foreground` | `color-mix(in oklab, #095046 80%, white)` | Subjudul, metadata, placeholder, teks bantuan (`5.6:1` di putih) |
| `text-primary` / `bg-primary` | `--brand-green-deep` (`#095046`) | Tombol primer, judul panel admin, angka KPI utama |
| `bg-secondary` / `text-secondary-foreground` | `color-mix(in oklab, #39BA87 10%, white)` / `#095046` | Hover item menu/select, pill tombol sekunder, highlight baris |
| `text-brand-green-text` | `color-mix(in oklab, #39BA87 38%, #095046)` | Eyebrow label hijau & teks status positif di latar terang (`5.5:1`) |
| `bg-green-100` | `color-mix(in oklab, #39BA87 22%, white)` | Pill badge status aktif/hadir/final bersama `text-brand-green-deep` |
| `bg-brand-green-night` | `color-mix(in oklab, #095046 78%, black)` | Sidebar admin, hover tombol primer gelap, dasar `.display-bg` |
| `bg-gold-50` / `bg-gold-100` | `10%` / `25%` mix `--brand-gold` + white | Latar alert info publikasi, badge Admin/Draft |
| `text-brand-gold-text` | `color-mix(in oklab, #FEB738 60%, black)` | Teks badge emas/peringatan di latar terang (`6.2:1`) |
| `text-brand-gold-soft` | `color-mix(in oklab, #FEB738 70%, white)` | Teks & badge emas di atas latar hijau gelap (`9:1`) |

### 2.3 Kelas Utilitas Latar Khusus
- `.page-bg`: Gradien radial lembut hijau + emas di atas `#FFFFFF → var(--surface)` (dipakai untuk halaman autentikasi, form, profil, absen).
- `.display-theme` + `.display-bg`: Mengubah variabel `--background`, `--card`, `--ink`, `--line`, `--brand-green-text`, dan `--brand-gold-text` otomatis untuk layar videotron/proyektor.
- `.site-container`: Lebar maksimum `1280px` dengan gutter horizontal `20px` (mobile) dan `32px` (`md:` ke atas).

### 2.4 Pemetaan Kode Hex Lama → Token Semantik
Saat merapikan atau membuat komponen baru, gunakan padanan berikut (hindari literal hex baru):

| Hex Lama | Ganti Dengan Token Semantik |
| --- | --- |
| `#04362F` | `brand-green-night` |
| `#095046`, `#073B33` | `primary` / `brand-green-deep` / `ink` |
| `#1E7F62` | `brand-green-text` |
| `#4F7A72` | `ink-muted` |
| `#F4F8F7`, `#F4F8F6` | `surface` |
| `#DCE8E5`, `#DDE7E2` | `line` |
| `#EEF8F3`, `#E7F3EF`, `#D9F0E4`, `#DFF3EA` | `secondary` / `green-100` |
| `#FFF7E8` | `gold-50` |
| `#9A6A12` | `brand-gold-text` |

---

## 3. Tipografi, Angka, & Tata Letak

### 3.1 Font Family
Dimuat di [app/layout.tsx](./app/layout.tsx) melalui `next/font/google`:
- **Heading (`font-heading`)**: `Poppins` (weight `600`, `700`) — dipakai pada `H1–H3`, angka statistik/KPI, judul dialog, dan judul section.
- **Body & UI (`font-sans`)**: `Inter` — dipakai sebagai default seluruh aplikasi, tombol, label, tabel, dan input.
- **Angka Dinamis**: Selalu tambahkan `tabular-nums` pada countdown, jam, jumlah peserta, persentase, kode kamar, dan counter agar angka tidak bergeser saat berubah.

### 3.2 Skala Spasi, Radius, & Shadow
Basis `--radius: 1rem` (`16px` via `@theme inline`):
- **Kontrol form & input standar** (`Input`, `SelectTrigger`, `Textarea`, `Button` form/dialog): `rounded-xl` (`~11–12px` / `rounded-xl`) dengan `border-line`.
- **Item menu di dalam popup** (`SelectItem`, `DropdownMenuItem`): `rounded-lg`.
- **Popup & dropdown container** (`SelectContent`, `DropdownMenuContent`): `rounded-xl` atau `rounded-2xl`, `border border-line bg-popover p-1.5 shadow-lg`.
- **Kartu konten & dialog**: `rounded-2xl` (kartu admin/tabel) hingga `rounded-3xl` (kartu utama landing, hero publikasi, form peserta).
- **Navigasi & CTA utama**: `rounded-full` (filter chip, capsule navbar, tombol CTA landing).

### 3.3 Target Sentuh & Aksesibilitas
- **Target sentuh minimal mobile**: `min-h-11` (`44px`) untuk seluruh tombol aksi utama, item dropdown/select yang interaktif di layar sentuh, tab, dan tombol form (`h-11` / `h-12`).
- **Kontrol toolbar desktop/admin yang padat**: `h-10` (`40px`) diperbolehkan pada baris filter/toolbar horizontal, tetap menjaga area klik nyaman (`min-h-10`) di breakpoint kecil.
- **Input teks di mobile**: Gunakan `text-base md:text-sm` atau `min-h-11 text-base` pada form publik/peserta agar Safari iOS tidak melakukan zoom paksa (`font-size >= 16px`).
- **Focus Ring Standar**: `focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:border-ring` (atau `focus-visible:outline-brand-gold` pada latar hijau gelap).

---

## 4. Standar Komponen Reusable (`components/ui/*`)

Semua komponen di bawah menggunakan **shadcn/ui (`base-nova`)**. Gunakan varian resmi alih-alih merakit elemen mentah:

### 4.1 Button ([components/ui/button.tsx](./components/ui/button.tsx))
| Varian | Kapan Dipakai |
| --- | --- |
| `default` | Aksi primer standar (`bg-primary text-primary-foreground hover:bg-brand-green-night`) |
| `brand` | Tombol CTA gradien merek (`from-brand-green-deep to-brand-green-night`, `rounded-full`) untuk Hero, Login, & Portal |
| `outline` | Aksi sekunder / tombol Batal / Export (`border-line bg-background text-primary hover:bg-secondary`) |
| `secondary` | Aksi pendukung lembut (`bg-secondary text-secondary-foreground`) |
| `ghost` | Tombol ikon toolbar, toggle ringkas, tutup drawer/collapse |
| `destructive` | Aksi hapus permanen (`bg-danger/10 text-danger` atau `bg-danger text-white` pada tombol konfirmasi modal) |
| `chip` / `chip-active` | Tombol filter pill pada daftar materi, notula, galeri, dan filter admin |
| `link` | Tautan teks sejajar baris |

**Skala Ukuran Resmi `Button`**:
- `xs` (`h-7`): chip metadata padat / aksi inline mikro di dalam tabel desktop.
- `sm` (`h-9`): tombol aksi sekunder di kartu/toolbar padat.
- `default` (`h-10 rounded-xl px-4`): standar tombol toolbar admin & panel filter.
- `lg` (`h-11 rounded-xl px-5`): standar tombol submit form, tombol modal, & aksi utama mobile (`≥ 44px`).
- `xl` (`min-h-12 rounded-full px-6`): CTA utama halaman publik, login, & absen QR.
- `icon-sm` (`size-9`), `icon` (`size-10`), `icon-lg` (`size-11`): tombol hanya ikon (wajib `aria-label`).

### 4.2 Select & Combobox ([components/ui/select.tsx](./components/ui/select.tsx), [components/ui/command.tsx](./components/ui/command.tsx))
- **Semua pilihan daftar tertutup wajib memakai `<Select>`** (`SelectTrigger`, `SelectValue`, `SelectContent`, `SelectGroup`, `SelectItem`). Dilarang memakai `<select>` HTML mentah.
- **Ukuran `SelectTrigger`**:
  - `sm`: `h-9 rounded-xl` (aksi baris tabel padat)
  - `default`: `h-10 rounded-xl` (filter toolbar admin & publikasi)
  - `lg`: `h-11 rounded-xl` (input select di dalam Form & Dialog, seragam dengan `Input`)
- **Konsistensi Popup (`SelectContent`)**:
  - Selalu gunakan `alignItemWithTrigger={false}` dan `sideOffset={4}` secara default agar daftar terbuka rapi tepat di bawah trigger (`border-line bg-popover p-1.5 shadow-lg`).
  - Setiap `<SelectItem>` memakai `min-h-10 rounded-lg` dan highlight `focus:bg-secondary focus:text-primary` dengan ikon centang `text-brand-green-text`.
- **Untuk FormData (`<form action={...}>`)**: Kirim prop `name="..."` dan `defaultValue="..."` pada `<Select>` (Base UI otomatis menyinkronkan hidden input).
- **Untuk daftar searchable / boleh ketik baru** (mis. `Perwakilan Daerah`): Gunakan `Popover` + `Command` (`DaerahCombobox`).

### 4.3 DropdownMenu ([components/ui/dropdown-menu.tsx](./components/ui/dropdown-menu.tsx))
- Gunakan `<DropdownMenuTrigger render={<Button ... />} />` atau elemen trigger dengan `focus-visible` yang jelas dan `aria-label`.
- `DropdownMenuContent`: `rounded-2xl border border-line bg-popover p-1.5 shadow-lg` (pengecualian khusus navbar publik glassmorphism dapat menambah efek `backdrop-blur` tanpa mengubah token teks/pemisah).
- `DropdownMenuItem`: minimal tinggi `min-h-10` (atau `min-h-11` di navigasi sentuh publik), `rounded-lg`, teks `text-ink`, highlight `bg-secondary text-primary`, dan varian `destructive` untuk hapus/keluar.

### 4.4 Input, Search Input & Textarea ([components/ui/input.tsx](./components/ui/input.tsx), [components/ui/input-group.tsx](./components/ui/input-group.tsx), [components/ui/textarea.tsx](./components/ui/textarea.tsx))
- Gunakan `<Input>` untuk seluruh kolom teks, email, nomor, tanggal, dan file.
- Gunakan `<PasswordInput>` ([components/ui/password-input.tsx](./components/ui/password-input.tsx)) untuk seluruh kolom kata sandi.
- **Pola Standar Kotak Pencarian**: Gunakan `<InputGroup>` dengan `<InputGroupAddon>` (`<Search />`) di kiri + tombol clear `<InputGroupButton>` opsional di kanan, atau `<Input className="pl-9 ...">` dengan tinggi `h-10` (toolbar) / `h-11` (form) / `h-12` (mobile form utama) dan `rounded-xl` (atau `rounded-full` pada bilah publikasi). Hindari `<input>` HTML mentah.
- `<Textarea>`: standar `rounded-xl border-line bg-background px-3.5 py-2.5 text-base md:text-sm`.

### 4.5 Badge, Dialog, Drawer, & Tabs
- **Status Badge** ([components/ui/badge.tsx](./components/ui/badge.tsx)):
  - Sukses / Hadir / Final: `bg-green-100 text-brand-green-deep border-transparent`
  - Peringatan / Draf / Admin role tag: `bg-gold-50 text-brand-gold-text border-brand-gold-soft/60`
  - Error / Nonaktif / Ditolak: `bg-danger/10 text-danger border-danger/20`
  - Netral: `bg-surface text-ink-muted border-line`
- **Dialog vs Drawer**: Gunakan `Dialog` di desktop/admin dan `Drawer` untuk sheet geser bawah pada mobile publik bila konten eksplorasi/lokasi panjang.
- **Tabs**: Selalu gunakan `Tabs` + `TabsList` + `TabsTrigger` + `TabsContent` untuk perpindahan mode konten utama (mis. Rundown, Monitoring Daerah, Pengaturan).

---

## 5. Checklist QA UI/UX Sebelum Merge / Rilis

1. **Konsistensi Komponen**: Tidak ada `<select>`, `<textarea>`, atau `<input type="search|text|email">` mentah di `app/` maupun `components/` (di luar `components/ui/`).
2. **Konsistensi Token**: Tidak ada hex acak di luar palet BMH (`app/globals.css`).
3. **Zero Horizontal Overflow**: `document.documentElement.scrollWidth <= window.innerWidth` pada viewport `390×844` (Mobile), `768×1024` (Tablet), dan `1440×900` (Desktop).
4. **Target Sentuh & Navigasi Keyboard**: Semua kontrol interaktif mobile nyaman disentuh (`≥ 40–44px`), dan `Tab` / `Enter` / `Escape` berjalan baik pada seluruh `Select`, `DropdownMenu`, `Dialog`, dan `Drawer`.
5. **Validasi Otomatis**: `npm run test`, `npm run lint`, dan `npm run build` lulus tanpa error, serta audit Playwright bebas console/hydration error.
