import "server-only";
import QRCode from "qrcode";
import { jsPDF } from "jspdf";
import { createUserQrToken } from "@/lib/absen-token";
import { wibDateStamp } from "@/lib/attendance-export";
import { ROLE_LABEL } from "@/lib/user-schema";
import { userExportScopeInfo, type UserExportScope } from "@/lib/user-export";
import type { UserRow } from "@/lib/user-row";

export type UserQrBulkFormat = "pdf" | "zip";

const QR_COLORS = {
  dark: "#095046",
  light: "#FFFFFF",
} as const;

export function sanitizeQrSlug(text: string): string {
  const cleaned = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);
  return cleaned || "user";
}

export function userQrDisplayName(user: Pick<UserRow, "email" | "profile">): string {
  return (
    user.profile.nama?.trim() ||
    user.profile.nama_google?.trim() ||
    user.email.split("@")[0] ||
    "Peserta"
  );
}

export function buildSingleUserQrFilename(user: Pick<UserRow, "email" | "profile">): string {
  return `qr-${sanitizeQrSlug(userQrDisplayName(user))}.png`;
}

export function buildBulkUserQrFilename(
  scope: UserExportScope,
  format: UserQrBulkFormat,
  generatedAt = new Date(),
): string {
  const tag = scope.kind === "all" ? "semua" : "terfilter";
  return `qr-user-bmh-${tag}-${wibDateStamp(generatedAt)}.${format}`;
}

export async function buildSingleUserQrPng(user: Pick<UserRow, "id">): Promise<Buffer> {
  const token = createUserQrToken(user.id);
  return QRCode.toBuffer(token, {
    type: "png",
    errorCorrectionLevel: "M",
    width: 600,
    margin: 2,
    color: QR_COLORS,
  });
}

export async function buildUsersQrPdf(
  scope: UserExportScope,
  users: UserRow[],
  generatedAt = new Date(),
): Promise<Buffer> {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const marginX = 12;
  const colGap = 8;
  const rowGap = 6;
  const cardW = (pageW - marginX * 2 - colGap) / 2;
  const cardH = 78;

  doc.setProperties({ title: "QR Code Absensi User BMH", author: "Absensi BMH" });

  const timestamp = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(generatedAt);

  const scopeSummary = userExportScopeInfo(scope)
    .filter(({ v }) => v !== "-" && v !== "Semua" && v !== "Semua Jabatan")
    .map(({ k, v }) => `${k}: ${v}`)
    .join(" · ");

  const drawPageHeader = (isFirstPage: boolean) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(isFirstPage ? 15 : 11);
    doc.setTextColor("#095046");
    doc.text("QR Code Absensi Peserta BMH", marginX, isFirstPage ? 15 : 14);
    if (isFirstPage) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor("#526A63");
      const meta = `Total: ${users.length} user · Diekspor: ${timestamp} WIB${scopeSummary ? ` · ${scopeSummary}` : ""}`;
      const lines = doc.splitTextToSize(meta, pageW - marginX * 2) as string[];
      doc.text(lines.slice(0, 2), marginX, 20.5);
    }
  };

  drawPageHeader(true);

  if (users.length === 0) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    doc.setTextColor("#526A63");
    doc.text("Tidak ada pengguna yang sesuai untuk dicetak.", marginX, 42);
  } else {
    const qrDataUrls = await Promise.all(
      users.map((u) =>
        QRCode.toDataURL(createUserQrToken(u.id), {
          errorCorrectionLevel: "M",
          width: 420,
          margin: 1,
          color: QR_COLORS,
        }),
      ),
    );

    const perPage = 6;
    for (let i = 0; i < users.length; i++) {
      const slot = i % perPage;
      if (i > 0 && slot === 0) {
        doc.addPage();
        drawPageHeader(false);
      }

      const col = slot % 2;
      const row = Math.floor(slot / 2);
      const isFirstPage = i < perPage;
      const startY = isFirstPage ? 28 : 22;
      const x = marginX + col * (cardW + colGap);
      const y = startY + row * (cardH + rowGap);

      const u = users[i];
      const name = userQrDisplayName(u);
      const wilayahOrRole =
        u.profile.perwakilan_daerah?.trim() ||
        u.tenantNama?.trim() ||
        ROLE_LABEL[u.role];
      const subParts = [ROLE_LABEL[u.role]];
      if (u.kamar) subParts.push(`Kamar ${u.kamar}`);

      // Bingkai kartu
      doc.setDrawColor("#D6E5DE");
      doc.setFillColor("#FFFFFF");
      doc.roundedRect(x, y, cardW, cardH, 3, 3, "FD");

      // Header pita hijau kartu
      doc.setFillColor("#095046");
      doc.roundedRect(x, y, cardW, 7.5, 3, 3, "F");
      doc.rect(x, y + 4.5, cardW, 3, "F");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor("#FFFFFF");
      doc.text("RAPAT KERJA BMH • QR ABSENSI", x + 4, y + 5);
      doc.setTextColor("#FEB738");
      doc.text(`#${String(i + 1).padStart(3, "0")}`, x + cardW - 4, y + 5, { align: "right" });

      // Gambar QR Code
      const qrSize = 41;
      const qrX = x + (cardW - qrSize) / 2;
      const qrY = y + 10;
      doc.addImage(qrDataUrls[i], "PNG", qrX, qrY, qrSize, qrSize);

      // Identitas peserta
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor("#095046");
      const nameLines = (doc.splitTextToSize(name, cardW - 10) as string[]).slice(0, 2);
      doc.text(nameLines, x + cardW / 2, qrY + qrSize + 5.5, { align: "center" });

      const subY = qrY + qrSize + 5.5 + nameLines.length * 4;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor("#526A63");
      const wilayahLine = (doc.splitTextToSize(wilayahOrRole, cardW - 10) as string[])[0] ?? "";
      doc.text(wilayahLine, x + cardW / 2, Math.min(y + cardH - 7, subY), { align: "center" });

      doc.setFontSize(7);
      doc.setTextColor("#1E7F62");
      doc.text(subParts.join(" · "), x + cardW / 2, y + cardH - 3, { align: "center" });
    }
  }

  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor("#6B7F78");
    doc.text(`Halaman ${p} dari ${totalPages}`, pageW - marginX, pageH - 6, { align: "right" });
  }

  return Buffer.from(doc.output("arraybuffer"));
}

// ---------- Pembentuk arsip ZIP standar (metode STORE / 0, CRC-32 IEEE) ----------

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildZipStore(entries: { name: string; data: Buffer }[]): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, "utf8");
    const crc = crc32(entry.data);
    const size = entry.data.length;

    const local = Buffer.allocUnsafe(30 + nameBuf.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    local.writeUInt16LE(0, 8); // method: STORE
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(size, 18);
    local.writeUInt32LE(size, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    nameBuf.copy(local, 30);

    localParts.push(local, entry.data);

    const central = Buffer.allocUnsafe(46 + nameBuf.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(size, 20);
    central.writeUInt32LE(size, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    nameBuf.copy(central, 46);

    centralParts.push(central);
    offset += local.length + size;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.allocUnsafe(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

export async function buildUsersQrZip(
  users: Pick<UserRow, "id" | "email" | "profile">[],
): Promise<Buffer> {
  const entries = await Promise.all(
    users.map(async (u, idx) => {
      const png = await buildSingleUserQrPng(u);
      const slug = sanitizeQrSlug(userQrDisplayName(u));
      const prefix = String(idx + 1).padStart(3, "0");
      return { name: `${prefix}-${slug}.png`, data: png };
    }),
  );
  return buildZipStore(entries);
}
