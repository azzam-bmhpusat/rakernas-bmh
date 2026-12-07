// content/rakernas.ts
// Single source of truth untuk seluruh teks, jadwal, tarif, dan tautan landing page Rakernas BMH (/)

export interface NavItem {
  label: string;
  href: string;
}

export interface EventInfo {
  name: string;
  title: string;
  theme: string;
  dateDays: string;
  dateMonthYear: string;
  hotel: string;
  address: string;
  mapsUrl: string;
  countdownTarget: string; // ISO 8601 string
  logoSrc: string;
  logoAlt: string;
}

export interface RundownItem {
  time: string;
  title: string;
  note?: string;
  /** Judul bagian; baris berurutan dengan section sama dikelompokkan di tampilan. */
  section?: string;
  /** Sub-poin bernomor di bawah judul. */
  details?: string[];
  /** Penanggung jawab acara: PIC, MC, pemateri, notulensi, admin Zoom, imam, dll. */
  pic?: RundownPic[];
  /** Inti acara: ditandai ❖ di tampilan (di Hari 1 lewat judul bagian). */
  core?: boolean;
}

export interface RundownPic {
  /** Label peran; kosong = nama ditampilkan tanpa label. */
  role?: string;
  name: string;
}

export interface DresscodeItem {
  src: string;
  alt: string;
  day: string;
  desc: string;
}

export interface GalleryItem {
  src: string;
  caption: string;
  /** Atribusi foto berlisensi (mis. Wikimedia Commons). */
  credit?: string;
  /** Keterangan singkat, ditampilkan saat foto diperbesar. */
  description?: string;
  /** Kata kunci pencarian Google Maps untuk titik lokasi tempat ini. */
  mapsQuery?: string;
  /** Poin singkat "ada apa di sini". */
  highlights?: string[];
}

export interface TransportItem {
  name: string;
  icon: "train" | "bus" | "plane";
  accessInfo: string;
  distanceInfo: string;
  transportMode: string;
  estimatedFare: string;
  travelMode: "walking" | "driving";
  description: string;
  /** Nama titik asal yang digunakan Google Maps untuk rute menuju hotel. */
  mapsQuery: string;
  /** Kurang dari 500 m dari hotel: tombol "Jalan kaki ke hotel" ditampilkan. */
  withinWalkingDistance?: boolean;
  /** Jarak ke hotel, tampil sebagai chip di judul dropdown (mis. "±660 m"). */
  distance: string;
  /** Pilihan rute transportasi umum menuju hotel. */
  publicTransit?: TransitOption[];
  /** Saran singkat memilih di antara opsi transportasi umum. */
  publicTransitTip?: string;
}

export interface TransitOption {
  title: string;
  /** Ringkasan waktu dan tarif. */
  summary: string;
  steps: string[];
}

export interface FooterInfo {
  logoSrc: string;
  logoAlt: string;
  text: string;
  committee: {
    label: string;
    url: string;
    /** Nomor WhatsApp panitia dalam format lokal (sama dengan `url`). */
    phone: string;
  };
}

export interface SiteMetadata {
  title: string;
  description: string;
  lang: string;
}

// ---------------------------------------------------------------------------
// DATA IMPLEMENTASI
// ---------------------------------------------------------------------------

export const SITE_METADATA: SiteMetadata = {
  title: "Rakernas BMH",
  description: "Rapat Kerja Nasional BMH 2027. 01–03 Desember 2026 di Hotel Luminor Kota Jakarta Barat.",
  lang: "id",
};

// Tema acara: tampil di hero beranda dan dipakai untuk Open Graph.
export const EVENT_THEME =
  "Akselerasi Pertumbuhan dan Penguatan Resiliensi Menuju BMH Unggul 2030";

export const EVENT_INFO: EventInfo = {
  name: "Rakernas BMH",
  title: "Rapat Kerja Nasional BMH 2027",
  theme: EVENT_THEME,
  dateDays: "01 - 03",
  dateMonthYear: "Desember 2026",
  hotel: "Hotel Luminor",
  address: "Jl. Raya Mangga Besar No.73 1, RT.1/RW.2, Tangki, Kec. Taman Sari, Kota Jakarta Barat, Daerah Khusus Ibukota Jakarta 11170",
  mapsUrl: "https://maps.app.goo.gl/d4RQdTwK9jbx4qZD8",
  countdownTarget: "2026-12-01T10:00:00+07:00",
  logoSrc: "/logo-rakernas-nav.png",
  logoAlt: "Logo Rakernas BMH 2027",
};

/** Anchor section beranda yang muncul di navbar (href "#id"). */
export const NAV_ITEMS: NavItem[] = [
  { label: "Rundown Acara", href: "#rundown" },
  { label: "Dress Code", href: "#dresscode" },
];

/** Tautan navbar: href "/path" = halaman, "#id" = section di beranda. */
export interface NavMenuLink extends NavItem {
  children?: undefined;
}

/** Menu bertingkat (muncul saat hover di desktop, accordion di HP/tablet). */
export interface NavMenuGroup {
  label: string;
  href?: undefined;
  children: NavItem[];
}

export type NavMenuEntry = NavMenuLink | NavMenuGroup;

export const PUBLIKASI_MENU: NavItem[] = [
  { label: "Foto Galeri Kegiatan", href: "/publikasi/foto-galeri-kegiatan" },
  { label: "Materi Presentasi Rakernas", href: "/publikasi/materi-presentasi-rakernas" },
  { label: "Notula Rapat", href: "/publikasi/notula-rapat" },
];

/** Satu sumber kebenaran menu navbar halaman publik. */
export const NAV_MENU: NavMenuEntry[] = [
  { label: "Beranda", href: "/" },
  ...NAV_ITEMS,
  { label: "Informasi Kamar Hotel", href: "/informasi-kamar-hotel" },
  { label: "Peraturan Acara", href: "/peraturan-acara" },
  { label: "Publikasi", children: PUBLIKASI_MENU },
];

// Rundown resmi Rakernas BMH 2027. Tanggal tiap hari dihitung dari pengaturan acara (event_settings.starts_at).
// `section` = judul bagian (dikelompokkan di tampilan), `details` = sub-poin bernomor.
const PANITIA: RundownPic[] = [{ role: "PIC", name: "Panitia" }];
const HADROH: RundownPic[] = [{ name: "Tim Hadroh Santri YPPH Depok" }];
const NOTULENSI: RundownPic = { role: "Notulensi", name: "Rizki A" };
const ADMIN_ZOOM: RundownPic = { role: "Admin Zoom", name: "Firman" };

export const RUNDOWN_DATA: Record<"hari1" | "hari2" | "hari3", RundownItem[]> = {
  hari1: [
    { section: "Registrasi Peserta", time: "10.00 - 12.00", title: "Kedatangan peserta di lobi utama hotel, dilanjutkan menuju area registrasi", pic: PANITIA },
    { section: "Registrasi Peserta", time: "10.00 - 12.00", title: "Registrasi ulang dan pengambilan goodybag Rakernas Kit di meja registrasi", pic: PANITIA },
    { section: "Registrasi Peserta", time: "10.00 - 12.00", title: "Makan siang dan istirahat di ruang transit/restoran", pic: PANITIA },
    { section: "Registrasi Peserta", time: "12.00 - 12.30", title: "Shalat berjamaah di musholla", pic: PANITIA },
    { section: "Registrasi Peserta", time: "12.30 - 12.45", title: "Peserta memasuki ruang acara paling lambat pukul 12.45 WIB", pic: PANITIA },

    { section: "Pembukaan", time: "12.30 - 12.45", title: "Ruang Zoom untuk peserta online dibuka", pic: PANITIA },
    { section: "Pembukaan", time: "12.45 - 13.00", title: "Penampilan Tim Hadroh dari Santri Binaan BMH", pic: HADROH },
    { section: "Pembukaan", time: "13.00 - 13.10", title: "Pembukaan oleh MC", pic: [{ role: "MC", name: "Mr. Hadi dan Dian" }] },
    { section: "Pembukaan", time: "13.10 - 13.20", title: "Tilawah", pic: [{ role: "Qari", name: "Ustadz. Ruhul Muhammad" }] },
    { section: "Pembukaan", time: "13.20 - 13.30", title: "Menyanyikan Indonesia Raya & Mars BMH", pic: [{ role: "Dirigen", name: "Firman (Panitia)" }] },
    { section: "Pembukaan", time: "13.30 - 13.40", title: "Penampilan Tim Hadroh", pic: HADROH },
    { section: "Pembukaan", time: "13.40 - 13.50", title: "Sambutan Ketua Panitia Rakernas BMH", pic: [{ role: "Sambutan", name: "Bati, S.Psi M.M" }] },
    { section: "Pembukaan", time: "13.50 - 14.00", title: "Sambutan Ketua Pengurus BMH", pic: [{ role: "Sambutan", name: "Supendi, S.Kom., M.M." }] },
    { section: "Pembukaan", time: "14.00 - 14.15", title: "Sambutan Ketua Pembina BMH dan Pembukaan Acara secara resmi", pic: [{ role: "Sambutan", name: "Dr. Suwito Fatah, M.M" }] },
    {
      section: "Pembukaan",
      time: "14.15 - 14.45",
      title: "Pengumuman dan penyerahan Apresiasi BMH Award 2026 + foto bersama",
      pic: [
        { role: "Diumumkan", name: "MC" },
        { role: "Diserahkan", name: "Dirzawa, Ketua Pembina, Ketua Pengawas (masing-masing didampingi 1 pengurus BMH)" },
      ],
    },
    { section: "Pembukaan", time: "14.45 - 14.55", title: "Pembacaan doa", pic: [{ role: "Doa", name: "Ustadz. Suhardi Sukiman, S.Th.I., M.Pd. (Ketua DPW Hidayatullah DKI Jakarta)" }] },
    { section: "Pembukaan", time: "14.55 - 15.00", title: "Penutup acara oleh MC", pic: [{ role: "MC", name: "Mr. Hadi dan Dian" }] },

    { section: "Check-in Kamar Hotel", time: "15.00 - 16.00", title: "Check-in kamar hotel (kunci diambil di meja registrasi)", pic: PANITIA },

    {
      section: "Orientasi Kelembagaan",
      time: "16.00 - 16.40",
      title: "Orientasi Kelembagaan",
      core: true,
      pic: [{ role: "Narasumber", name: "Dr. Suwito Fatah, M.M." }, { role: "MC", name: "Bati" }, NOTULENSI, ADMIN_ZOOM],
    },
    { section: "Orientasi Kelembagaan", time: "16.40 - 16.50", title: "Coffee Break" },

    {
      section: "Isu Strategis Pengelolaan Zakat Nasional",
      time: "16.50 - 17.45",
      title: "Isu Strategis Pengelolaan Zakat Nasional",
      core: true,
      pic: [{ role: "Narasumber", name: "Prof. Dr. Waryono Abdul Ghofar, M.Ag." }, { role: "MC", name: "Rama Wijaya, S.Sos" }, NOTULENSI, ADMIN_ZOOM],
    },
    { section: "Isu Strategis Pengelolaan Zakat Nasional", time: "17.45 - 19.30", title: "Ishoma" },

    {
      section: "Laporan Kinerja BMH 2026",
      time: "19.30 - 20.00",
      title: "Laporan Kinerja BMH 2026",
      core: true,
      pic: [{ role: "Narasumber", name: "Rama Wijaya, S.Sos" }, { role: "MC", name: "IAZ" }, NOTULENSI, ADMIN_ZOOM],
    },

    {
      section: "Sosialisasi Kebijakan",
      time: "20.00 - 20.30",
      title: "Sosialisasi Kebijakan",
      core: true,
      pic: [{ role: "Narasumber", name: "Tri Winarno, S.E., M.M." }, { role: "MC", name: "IAZ" }, NOTULENSI, ADMIN_ZOOM],
    },

    {
      section: "Paparan Strategi 2027",
      time: "20.30 - 21.30",
      title: "Paparan Strategi 2027",
      core: true,
      pic: [{ role: "Narasumber", name: "Supendi, S.Kom., M.M" }, { role: "MC", name: "Bati" }, NOTULENSI, ADMIN_ZOOM],
    },
  ],
  hari2: [
    { time: "03.00 - 04.00", title: "Sholat Lail", pic: [{ role: "Imam", name: "Ustadz. Kadir" }] },
    { time: "04.00 - 04.30", title: "Sholat Shubuh & Wirid", pic: [{ role: "Imam & Wirid", name: "Ustadz. Bati" }] },
    { time: "04.30 - 06.00", title: "Tausiyah (1)", core: true, pic: [{ role: "Narasumber", name: "K.H. Naspi Arsyad, Lc." }, { role: "MC", name: "IAZ" }] },
    { time: "06.00 - 08.00", title: "Olahraga, sarapan dan persiapan" },
    { time: "08.00 - 09.00", title: "Presentasi Pengawasan", core: true, pic: [{ role: "Narasumber", name: "Drs. Wahyu Rahman, M.E." }, { role: "MC", name: "IAZ" }, NOTULENSI, ADMIN_ZOOM] },
    { time: "09.00 - 10.30", title: "Presentasi Direktorat Prodaya", core: true, pic: [{ role: "Narasumber", name: "Kadir, S.Pd., M.M. & Rama W., S.Sos" }, NOTULENSI, ADMIN_ZOOM] },
    { time: "10.30 - 12.00", title: "Presentasi Direktorat Marketing", core: true, pic: [{ role: "Narasumber", name: "Zainal Abidin, S.M. & Tri Winarno, S.E., M.M." }, NOTULENSI, ADMIN_ZOOM] },
    { time: "12.00 - 13.00", title: "Ishoma" },
    { time: "13.00 - 15.00", title: "Presentasi Direktorat Seklem", core: true, pic: [{ role: "Narasumber", name: "Bati, S.Psi., M.M. & Rama Wijaya, S.Sos" }, NOTULENSI, ADMIN_ZOOM] },
    { time: "15.00 - 16.00", title: "Coffee Break" },
    { time: "16.00 - 17.30", title: "Presentasi Direktorat Operasional", core: true, pic: [{ role: "Narasumber", name: "Dr. Eko Mulyansyah, M.Ak & Tri Winarno, S.E., M.M." }, NOTULENSI, ADMIN_ZOOM] },
    { time: "17.30 - 19.30", title: "Ishoma" },
    { time: "19.30 - 20.25", title: "Presentasi Direktorat Jaringan", core: true, pic: [{ role: "Narasumber", name: "Firjun Zainaly & Rama W., S.Sos" }] },
  ],
  hari3: [
    { time: "03.00 - 04.00", title: "Sholat Lail", pic: [{ role: "Imam", name: "Ustadz. Bati" }] },
    { time: "04.00 - 04.30", title: "Sholat Shubuh & Wirid", pic: [{ role: "Imam & Wirid", name: "Ustadz. Ismail" }] },
    { time: "04.30 - 06.00", title: "Tausiyah (2)", core: true, pic: [{ role: "Narasumber", name: "K.H. Dr. Nashrul Haq, Lc., M.A." }, { role: "MC", name: "Syam" }] },
    { time: "06.00 - 07.00", title: "Olahraga, sarapan dan persiapan" },
    { time: "07.00 - 08.30", title: "Workshop Project Manajemen", core: true, pic: [{ role: "Narasumber", name: "Nurhadi + Rizky As'ady" }] },
    { time: "08.30 - 10.00", title: "Leadership Training", core: true, pic: [{ role: "Narasumber", name: "Mazz Reza Pranata" }] },
    { time: "10.00 - 10.30", title: "Pembacaan Rekomendasi", core: true, pic: [{ role: "PIC", name: "Sekretaris Pengurus" }] },
    {
      time: "10.30 - 12.00",
      title: "Penutupan",
      core: true,
      pic: [
        { role: "Pembukaan & Penutup", name: "MC" },
        { role: "Tilawah", name: "Amil" },
        { role: "Sambutan Ketua Panitia", name: "Bati, S.Psi., M.M." },
        { role: "Sambutan Ketua Pengurus", name: "Supendi, S.Kom., M.M." },
        { role: "Sambutan Pembina BMH", name: "drg. Fathul Adhim, M.Kes." },
        { role: "Pembacaan SK Penugasan", name: "Rama Wijaya" },
        { role: "Doa", name: "IAZ" },
      ],
    },
  ],
};

export const DRESSCODE_DATA: DresscodeItem[] = [
  {
    src: "/dresscode/1.png",
    alt: "Dress code hari pertama: kemeja lengan panjang, jas, dan songkok nasional",
    day: "Hari Pertama",
    desc: "Kemeja lengan panjang + Jas + Songkok Nasional.",
  },
  {
    src: "/dresscode/2.png",
    alt: "Dress code hari kedua: baju koko dan songkok nasional",
    day: "Hari Kedua",
    desc: "Baju koko + Songkok Nasional.",
  },
  {
    src: "/dresscode/3.png",
    alt: "Dress code hari ketiga: batik lengan panjang dan songkok nasional",
    day: "Hari Ketiga",
    desc: "Batik lengan panjang + Songkok Nasional.",
  },
];

export const LOCATION_DATA = {
  title: "Lokasi Rakernas",
  map: {
    // [longitude, latitude], dari tautan Maps pada situs resmi Hotel Luminor Kota.
    coordinates: [106.823191, -6.148531] as [number, number],
    zoom: 6,
    styleUrl: "https://tiles.openfreemap.org/styles/positron",
  },
  banner: {
    src: "/rakernas/hotel-grasia-banner.png",
    alt: "Hotel Luminor Kota Jakarta Barat",
  },
  hotel: EVENT_INFO.hotel,
  address: EVENT_INFO.address,
  mapsUrl: EVENT_INFO.mapsUrl,
  mapsButtonLabel: "Google Map Hotel Luminor",
  // Foto potret rasio 3:4 di public/galeri-fasilitas-hotel (kartu galeri berasio 3:4).
  gallery: [
    { src: "/galeri-fasilitas-hotel/gedung.jpg", caption: "Gedung" },
    { src: "/galeri-fasilitas-hotel/ruang-acara.png", caption: "Ruang Acara" },
    { src: "/galeri-fasilitas-hotel/ruang-makan.png", caption: "Ruang Makan" },
    { src: "/galeri-fasilitas-hotel/kamar.jpg", caption: "Kamar" },
    { src: "/galeri-fasilitas-hotel/belakang-gedung.jpg", caption: "Belakang Gedung" },
  ] as GalleryItem[],
};

/**
 * Ikon sekitar Blok M, M Bloc Space ditampilkan pertama. Foto: Wikimedia Commons.
 * Highlights mengikuti deskripsi panitia dan Wikipedia bahasa Indonesia (dicek Des 2026).
 */
export const JAKARTA_EXPLORE_GALLERY: GalleryItem[] = [
  {
    src: "/galeri-jakarta-explore/m-bloc-space.jpg",
    caption: "M Bloc Space",
    credit: "Foto: VulcanSphere / CC BY 4.0, Wikimedia Commons",
    mapsQuery: "M Bloc Space, Jl. Panglima Polim, Jakarta Selatan",
    highlights: ["Panggung musik & seni", "Kafe, restoran & bar", "Galeri seni", "M Bloc Market (produk UMKM)", "Bekas kompleks Peruri"],
  },
  {
    src: "/galeri-jakarta-explore/little-tokyo-melawai.jpg",
    caption: "Little Tokyo (Melawai)",
    credit: "Foto: 世書 名付 / CC BY 2.0, Wikimedia Commons",
    description: "Jalan Melawai di sekitar Blok M Square. Deretan restoran Jepang, lampion, dan papan nama beraksara Jepang. Paling ramai sore sampai malam, sekaligus spot foto favorit.",
    mapsQuery: "Little Tokyo Blok M, Jl. Melawai, Jakarta Selatan",
    highlights: ["Deretan restoran Jepang", "Lampion & papan aksara Jepang", "Spot foto favorit", "Ramai sore–malam"],
  },
  {
    src: "/galeri-jakarta-explore/blok-m-square.jpg",
    caption: "Blok M Square",
    credit: "Foto: VulcanSphere / CC BY 4.0, Wikimedia Commons",
    description: "Mall lama yang sudah jadi identitas kawasan sejak era Ali Sadikin. Masih ramai untuk belanja, kuliner, dan lantai kaset serta vinyl.",
    mapsQuery: "Blok M Square, Jakarta Selatan",
    highlights: ["Belanja", "Kuliner", "Lantai kaset & vinyl", "Ikon kawasan Blok M"],
  },
  {
    src: "/galeri-jakarta-explore/blok-m-hub.jpg",
    caption: "Blok M Hub",
    credit: "Foto: RasyaAbhirama13 / CC BY-SA 4.0, Wikimedia Commons",
    description: "Wajah baru yang menghubungkan MRT dan Terminal TransJakarta. Banyak gerai makan dan minuman; jadi titik transit sekaligus tempat nongkrong.",
    mapsQuery: "Blok M Hub Gojek",
    highlights: ["Penghubung MRT & Terminal TransJakarta", "Gerai makan & minuman", "Tempat nongkrong", "Di bawah Terminal Blok M"],
  },
  {
    src: "/galeri-jakarta-explore/masjid-agung-al-azhar.jpg",
    caption: "Masjid Agung Al-Azhar",
    credit: "Foto: Rhmtdns / CC BY-SA 4.0, Wikimedia Commons",
    mapsQuery: "Masjid Agung Al-Azhar Jakarta",
    highlights: ["Shalat berjamaah & Jumat", "Masjid bersejarah (1953–1958)", "Milik Yayasan Pesantren Islam Al-Azhar"],
  },
  {
    src: "/galeri-jakarta-explore/taman-literasi.jpg",
    caption: "Taman Literasi Martha Christina Tiahahu",
    credit: "Foto: RasyaAbhirama13 / CC BY-SA 4.0, Wikimedia Commons",
    description: "Taman kota yang direvitalisasi, buka 24 jam, sekitar 2 menit jalan kaki dari MRT. Ada kolam, plaza, ruang baca, dan sering jadi tempat acara. Cocok untuk duduk santai tanpa biaya.",
    mapsQuery: "Taman Literasi Martha Christina Tiahahu, Jakarta Selatan",
    highlights: ["Kolam & plaza", "Ruang baca", "Sering ada acara", "Buka 24 jam", "Gratis"],
  },
  {
    src: "/galeri-jakarta-explore/taman-bendera-pusaka.jpg",
    caption: "Taman Bendera Pusaka",
    credit: "Foto: RasyaAbhirama13 / CC BY-SA 4.0, Wikimedia Commons",
    description: "Ruang hijau besar (sekitar 5,5 hektare) hasil penggabungan Taman Ayodya, Taman Langsat, dan Taman Leuser, diresmikan Maret 2026. Zona Danau Ayodya tetap jadi ikonnya untuk jalan-jalan dan piknik. Gratis.",
    mapsQuery: "Taman Bendera Pusaka",
    highlights: ["Danau Ayodya", "Amfiteater tepi danau", "Jalan-jalan & piknik", "Ruang hijau ±5,5 ha", "Gratis"],
  },
  {
    src: "/galeri-jakarta-explore/stasiun-mrt-senayan.jpg",
    caption: "Stasiun MRT Senayan",
    credit: "Foto: Vulphere / CC BY 4.0, Wikimedia Commons",
    mapsQuery: "Stasiun MRT Senayan Mastercard, Jakarta",
    highlights: ["Stasiun bawah tanah", "Dekat fX Senayan & Ratu Plaza", "Dekat Halte Bundaran Senayan"],
  },
  {
    src: "/galeri-jakarta-explore/gbk.jpg",
    caption: "Stadion Utama Gelora Bung Karno",
    credit: "Foto: Nodanodaboo / CC BY-SA 4.0, Wikimedia Commons",
    description: "Stadion utama di kompleks olahraga Senayan, sekitar 5 km dari Blok M (MRT turun di Istora Mandiri atau Senayan). Area luarnya ramai sejak subuh untuk lari pagi dan olahraga, terutama akhir pekan.",
    mapsQuery: "Stadion Utama Gelora Bung Karno, Jakarta",
    highlights: [
      "Lari pagi di jogging track keliling stadion",
      "Hutan Kota GBK",
      "Senam & komunitas olahraga (Plaza Timur/Barat)",
      "Stadion Utama: sepak bola & konser",
      "Istora, Akuatik & lapangan tenis",
    ],
  },
  {
    src: "/galeri-jakarta-explore/stasiun-mrt-asean.jpg",
    caption: "MRT Jakarta di Stasiun ASEAN",
    credit: "Foto: VulcanSphere / CC BY 4.0, Wikimedia Commons",
    mapsQuery: "Stasiun MRT ASEAN",
    highlights: ["Stasiun layang", "Terhubung ke Halte CSW (TransJakarta)", "Dekat Sekretariat ASEAN"],
  },
  {
    src: "/galeri-jakarta-explore/stasiun-mrt-blok-m.jpg",
    caption: "Stasiun MRT Blok M",
    credit: "Foto: VulcanSphere / CC BY 4.0, Wikimedia Commons",
    mapsQuery: "Stasiun MRT Blok M BCA, Jakarta",
    highlights: ["Terhubung langsung ke Blok M Plaza", "Stasiun layang di Jl. Panglima Polim", "Dekat Terminal Blok M"],
  },
  {
    src: "/galeri-jakarta-explore/blok-m-plaza.jpg",
    caption: "Blok M Plaza",
    credit: "Foto: Vulphere / CC BY 4.0, Wikimedia Commons",
    mapsQuery: "Blok M Plaza",
    highlights: ["7 lantai area belanja", "Fesyen & kebutuhan harian", "Jajanan & kuliner", "Terhubung ke MRT Blok M"],
  },
  {
    src: "/galeri-jakarta-explore/terminal-blok-m.jpg",
    caption: "Terminal Blok M",
    credit: "Foto: Aqilla Rahmi / CC0, Wikimedia Commons",
    mapsQuery: "Terminal Blok M",
    highlights: ["Rute-rute TransJakarta", "Bus TransJabodetabek & JR Connexion", "Bus ke Bandara Soekarno-Hatta", "Blok M Hub di bawah tanah"],
  },
];

export const TRANSPORT_DATA = {
  title: "Info Transportasi",
  badge: "Panduan Transportasi",
  subtitle: "Akses menuju",
  description: "Pilih halte, terminal, stasiun kereta, atau bandara kedatangan, lalu buka rute menuju hotel pada peta.",
  travelNote: "Waktu perjalanan bersifat perkiraan. Akses jalan kaki mengikuti pintu keluar dan penyeberangan; waktu berkendara bergantung pada lalu lintas.",
  fareNote: "Harga merupakan perkiraan dan dapat berubah sesuai layanan, waktu pemesanan, serta biaya tambahan.",
  walkingLinkLabel: "Jalan kaki ke hotel",
  drivingLinkLabel: "Rute berkendara ke hotel",
  destination: {
    name: "Ambhara Hotel Jakarta",
    address: "Jl. Iskandarsyah I No.1, RT.5/RW.2, Melawai, Kec. Kby. Baru, Kota Jakarta Selatan, Daerah Khusus Ibukota Jakarta 12160",
  },
  // Informasi jarak, moda, dan kisaran harga mengikuti data yang diberikan panitia.
  items: [
    {
      name: "Halte Hotel Ambhara Blok M",
      icon: "bus",
      accessInfo: "Di dekat hotel",
      distanceInfo: "Sangat dekat, bisa jalan kaki",
      transportMode: "Ojek Online",
      estimatedFare: "Rp 5.000 – 10.000",
      travelMode: "walking",
      description: "Pilihan utama untuk turun di dekat Ambhara Hotel Jakarta. Periksa posisi halte dan penyeberangan pada peta sebelum berjalan ke pintu masuk hotel.",
      mapsQuery: "Halte Hotel Ambhara Blok M, Jalan Iskandarsyah, Jakarta Selatan",
      withinWalkingDistance: true,
      distance: "±50 m",
    },
    {
      name: "Terminal Blok M / Halte Transjakarta Blok M",
      icon: "bus",
      accessInfo: "Jalan kaki ±7 menit",
      distanceInfo: "Terminal Blok M dan MRT Blok M BCA berjarak sekitar 7 menit jalan kaki dari hotel",
      transportMode: "Ojek Online",
      estimatedFare: "Rp 10.000 – 15.000",
      travelMode: "walking",
      description: "Turun di kawasan Terminal Blok M atau halte Transjakarta Blok M, lalu lanjutkan berjalan kaki menuju Ambhara Hotel di Jalan Iskandarsyah. Ikuti jalur pejalan kaki dan penyeberangan pada peta.",
      mapsQuery: "Terminal Blok M, Jakarta Selatan",
      distance: "±550 m",
    },
    {
      name: "Stasiun MRT Blok M BCA",
      icon: "train",
      accessInfo: "Sekitar 660 m dari hotel",
      distanceInfo: "Sekitar 660 m dari hotel",
      transportMode: "Ojek Online",
      estimatedFare: "Rp 10.000 – 15.000",
      travelMode: "walking",
      description: "Setelah keluar dari Stasiun MRT Blok M BCA, lanjutkan berjalan kaki menuju Ambhara Hotel di Jalan Iskandarsyah. Pilih pintu keluar dan jalur penyeberangan sesuai petunjuk peta.",
      mapsQuery: "Stasiun MRT Blok M BCA, Jakarta Selatan",
      distance: "±660 m",
    },
    {
      name: "Stasiun Pasar Senen",
      icon: "train",
      accessInfo: "Transportasi online ke hotel",
      distanceInfo: "Tujuan: Jl. Iskandarsyah I, Melawai, Kebayoran Baru",
      transportMode: "Transportasi online",
      estimatedFare: "Rp 33.000 – 45.000",
      travelMode: "driving",
      description: "Dari Stasiun Pasar Senen, lanjutkan menuju Ambhara Hotel Jakarta di Jl. Iskandarsyah I, Melawai, Kebayoran Baru. Estimasi biaya transportasi sekitar Rp 33.000–45.000.",
      mapsQuery: "Stasiun Pasar Senen, Jakarta Pusat",
      distance: "±13 km",
    },
    // Rute umum dicek Des 2026: Koridor 1 Blok M–Kota sudah dihapus (koran-jakarta.com, 2024-12-23),
    // 7B Kampung Rambutan–Blok M, MRT Lebak Bulus–Blok M BCA Rp8.000.
    {
      name: "Stasiun Gambir",
      icon: "train",
      accessInfo: "Transportasi online ke hotel",
      distanceInfo: "Sekitar 10 km dari hotel",
      transportMode: "Transportasi online",
      estimatedFare: "Rp 45.000 – 70.000",
      travelMode: "driving",
      description: "Dari Stasiun Gambir, lanjutkan dengan taksi atau ojek online menuju Ambhara Hotel Jakarta di Jl. Iskandarsyah I, Melawai, Kebayoran Baru. Buka peta untuk rute berkendara dan estimasi waktu terkini.",
      mapsQuery: "Stasiun Gambir, Jakarta Pusat",
      distance: "±10 km",
      publicTransit: [
        {
          title: "MRT dari Bundaran HI",
          summary: "±45 menit · ojek ke MRT + tarif MRT",
          steps: [
            "Ojek atau taksi online dari Stasiun Gambir ke Stasiun MRT Bundaran HI Bank DKI (±3 km, 10–15 menit).",
            "Naik MRT arah Lebak Bulus, turun di Stasiun Blok M BCA (±15 menit).",
            "Jalan kaki ke hotel (±660 m).",
          ],
        },
      ],
    },
    {
      name: "Terminal Lebak Bulus",
      icon: "bus",
      accessInfo: "MRT langsung ke Blok M",
      distanceInfo: "Sekitar 8 km dari hotel",
      transportMode: "MRT atau transportasi online",
      estimatedFare: "Rp 35.000 – 55.000",
      travelMode: "driving",
      description: "Terminal Lebak Bulus bersebelahan dengan Stasiun MRT Lebak Bulus Grab. Cara paling mudah: naik MRT ke Blok M BCA. Bila membawa banyak barang, lanjutkan dengan taksi atau ojek online ke hotel.",
      mapsQuery: "Terminal Lebak Bulus, Jakarta Selatan",
      distance: "±8 km",
      publicTransit: [
        {
          title: "MRT Lebak Bulus – Blok M",
          summary: "±15 menit · Rp8.000",
          steps: [
            "Jalan kaki dari terminal ke Stasiun MRT Lebak Bulus Grab di sebelahnya.",
            "Naik MRT arah Bundaran HI, turun di Stasiun Blok M BCA (±15 menit, Rp8.000).",
            "Jalan kaki ke hotel (±660 m).",
          ],
        },
      ],
      publicTransitTip: "MRT bebas macet dan paling hemat; pilih transportasi online bila membawa banyak koper.",
    },
    {
      name: "Terminal Kampung Rambutan",
      icon: "bus",
      accessInfo: "Transportasi online ke hotel",
      distanceInfo: "Sekitar 17 km dari hotel",
      transportMode: "Transportasi online",
      estimatedFare: "Rp 60.000 – 95.000",
      travelMode: "driving",
      description: "Dari Terminal Kampung Rambutan, lanjutkan dengan taksi atau ojek online menuju Ambhara Hotel Jakarta. Waktu tempuh bergantung lalu lintas; buka peta untuk estimasi terkini.",
      mapsQuery: "Terminal Kampung Rambutan, Jakarta Timur",
      distance: "±17 km",
      publicTransit: [
        {
          title: "TransJakarta 7B",
          summary: "Langsung ke Blok M · Rp3.500 · 1–1,5 jam (ikut macet)",
          steps: [
            "Naik TransJakarta rute 7B (Kampung Rambutan – Blok M) dari Terminal Kampung Rambutan.",
            "Turun di Terminal Blok M, lalu jalan kaki ke hotel (±550 m).",
          ],
        },
      ],
    },
    // Halim terdekat dan CGK alternatif: turkishairlinesholidays.com/en-om/ambhara-hotel.
    {
      name: "Bandara Halim Perdanakusuma (HLP)",
      icon: "plane",
      accessInfo: "Bandara terdekat · Taksi/mobil ke hotel",
      distanceInfo: "Sekitar 11 km",
      transportMode: "Taksi Online",
      estimatedFare: "Rp 65.000 – 100.000",
      travelMode: "driving",
      description: "Bandara terdekat dari Ambhara Hotel Jakarta. Dari area kedatangan, lanjutkan dengan taksi atau mobil menuju hotel. Buka peta untuk rute berkendara dan estimasi waktu terkini.",
      mapsQuery: "Bandara Halim Perdanakusuma (HLP), Jakarta Timur",
      distance: "±11 km",
      publicTransit: [
        {
          title: "LRT + MRT",
          summary: "±1 jam · MRT ±Rp7.000 + tarif LRT",
          steps: [
            "Shuttle bandara atau ojek/taksi online ke Stasiun LRT Halim (±1,5 km, 5–10 menit).",
            "LRT Jabodebek Lin Bekasi arah Dukuh Atas, turun di Dukuh Atas (±30–35 menit). Jangan naik arah Jati Mulya.",
            "Jalan kaki ke MRT Dukuh Atas BNI (tap out lalu tap in), naik arah Lebak Bulus, turun di Blok M BCA (±15 menit, ±Rp7.000).",
          ],
        },
      ],
    },
    {
      name: "Bandara Soekarno–Hatta (CGK)",
      icon: "plane",
      accessInfo: "Alternatif bandara · Taksi/mobil ke hotel",
      distanceInfo: "Sekitar 30 km",
      transportMode: "Taksi Bandara",
      estimatedFare: "Rp 90.000 – 140.000",
      travelMode: "driving",
      description: "Alternatif bandara kedatangan menuju Ambhara Hotel Jakarta. Lanjutkan dengan taksi atau mobil dan sesuaikan titik awal pada peta dengan terminal kedatangan Anda.",
      mapsQuery: "Bandara Internasional Soekarno-Hatta (CGK), Tangerang, Banten",
      distance: "±30 km",
      publicTransit: [
        {
          title: "TransJakarta Transbandara",
          summary: "Langsung ke Blok M · Rp15.000 · 1–2 jam (ikut macet)",
          steps: [
            "Skytrain gratis dari terminal ke Stasiun KA Bandara, lalu naik bus Transbandara Blok M–Soekarno-Hatta.",
            "Turun di Terminal Blok M Jalur 6, lalu jalan kaki ke hotel (±550 m). Bus beroperasi 05.00–22.00, tiap 15–30 menit.",
          ],
        },
        {
          title: "Bus DAMRI",
          summary: "Langsung ke Terminal Blok M · Rp80.000",
          steps: [
            "Naik bus DAMRI jurusan Blok M dari terminal kedatangan, turun di Terminal Blok M.",
            "Dari Terminal Blok M jalan kaki ke hotel, hanya sekitar 500–600 m.",
          ],
        },
        {
          title: "Kereta bandara + MRT",
          summary: "Paling tepat waktu · ±1,5–2 jam · ±Rp77.000",
          steps: [
            "Skytrain gratis dari terminal ke Stasiun KA Bandara.",
            "KA Bandara (Commuter Line Basoetta), turun di BNI City (±45 menit, ±Rp70.000).",
            "Jalan kaki ke MRT Dukuh Atas BNI, naik arah Lebak Bulus, turun di Blok M BCA (±15 menit, ±Rp7.000).",
          ],
        },
      ],
      publicTransitTip: "Bawa banyak koper atau butuh waktu pasti? Pilih kereta + MRT. Ingin hemat tanpa ganti kendaraan? Pilih Transbandara.",
    },
  ] as TransportItem[],
};

export const INVITED_GUESTS_CONTENT = {
  badge: "Informasi Tamu",
  title: "Peserta Rakernas",
  description: "Temukan detail peserta berdasarkan nama, perwakilan daerah, atau jabatan.",
  statusAccepted: "Sudah diterima",
  acceptedGroupTitle: "Sudah diterima",
  searchLabel: "Cari peserta",
  searchPlaceholder: "Cari Nama Anda…",
  searchHint: "Ketik minimal 2 karakter. Hasil diperbarui otomatis saat Anda mengetik.",
  clearLabel: "Hapus pencarian",
  detailsTitle: "Detail Peserta",
  fields: {
    nama: "Nama",
    perwakilan_daerah: "Perwakilan daerah",
    jabatan: "Jabatan",
  },
  missingValue: "Belum dicantumkan",
  initialTitle: "Temukan Nama, Perwakilan Daerah, atau Jabatan Anda",
  initialDescription: "Mulai dengan mengetik nama, perwakilan daerah, atau jabatan pada kolom pencarian.",
  loading: "Sedang mencari peserta…",
  emptyTitle: "Peserta belum ditemukan",
  emptyDescription: "Coba kata kunci lain atau periksa kembali ejaan Anda.",
  errorTitle: "Pencarian belum tersedia",
  errorDescription: "Data tamu belum dapat dimuat. Silakan coba lagi.",
  invalidRequest: "Gunakan kata kunci 2–100 karakter dan nomor halaman yang valid.",
  retryLabel: "Coba lagi",
  previousLabel: "Sebelumnya",
  nextLabel: "Berikutnya",
  paginationLabel: "Halaman hasil pencarian peserta",
  resultsCount: (total: number) => `${total.toLocaleString("id-ID")} peserta ditemukan`,
  pageLabel: (page: number, totalPages: number) => `Halaman ${page} dari ${totalPages}`,
};

export const FOOTER_DATA: FooterInfo = {
  logoSrc: "/light-logo-dark-bg.png",
  logoAlt: "Logo Rakernas BMH 2027",
  text: "08-10 Desember 2026 | Hotel Luminor Kota Jakarta Barat @2026",
  committee: {
    label: "Panitia Rakernas",
    url: "https://wa.me/6289517795206",
    phone: "089517795206",
  },
};

export const HADROH_TEAM = {
  title: "Tim Hadroh",
  name: "Shoutul Hidayah",
  description: "Acara ini akan diiringi lantunan selawat dan tabuhan rebana dari Tim Hadroh Shoutul Hidayah, santri SMP–MA Hidayatullah Depok, yang turut menghadirkan suasana hangat dan penuh kebersamaan sepanjang acara.",
};
