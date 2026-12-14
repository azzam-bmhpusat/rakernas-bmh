import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const read = (rel: string) => fs.readFileSync(path.join(__dirname, "..", rel), "utf-8");

describe("UI admin mobile", () => {
  it("DialogFooter: tombol selebar dialog di HP, sejajar di sm+", () => {
    const dialog = read("components/ui/dialog.tsx");
    expect(dialog).toContain("*:data-[slot=button]:w-full");
    expect(dialog).toContain("sm:*:data-[slot=button]:w-auto");
  });

  it("header admin menampilkan foto profil, bukan ikon perisai atau lencana realtime", () => {
    const header = read("components/admin/admin-header.tsx");
    expect(header).toContain("<UserAvatar");
    expect(header).not.toContain("ShieldCheck");
    expect(header).not.toContain("Status koneksi realtime");
  });

  it("scan QR: pemilih sesi menyatu dengan kartu kamera di HP", () => {
    const scanner = read("components/admin/qr-scanner.tsx");
    expect(scanner).toContain('renderSessionPicker("-m")');
    expect(scanner).toContain("xl:hidden");
  });
});

describe("animasi sidebar", () => {
  it("panel desktop bergeser dengan transform, bukan left, dan tetap beranimasi saat reduced motion", () => {
    const sb = read("components/ui/sidebar.tsx");
    expect(sb).toContain("-translate-x-[110%]");
    expect(sb).toContain("duration-350");
    expect(sb).toContain("will-change-transform");
    expect(sb).not.toContain("motion-reduce:transition-none");
    expect(sb).not.toContain("group-data-[collapsible=offcanvas]:left-[calc");
  });

  it("sheet sidebar mobile meluncur penuh dari tepi", () => {
    const sb = read("components/ui/sidebar.tsx");
    expect(sb).toContain("data-[side=left]:data-starting-style:translate-x-[-100%]");
  });
});

describe("label select monitoring", () => {
  it("select menampilkan nama, bukan nilai mentah (id/kode)", () => {
    const board = read("components/admin/monitoring-daerah-board.tsx");
    expect(board).toContain("COMPLETENESS_LABELS");
    expect(board).toContain("SORT_LABELS");
    expect(board).not.toContain('<SelectValue placeholder="Semua Daerah" />');
    expect(board).not.toContain('<SelectValue placeholder="Urutkan" />');
  });
});
