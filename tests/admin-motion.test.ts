import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const read = (rel: string) => fs.readFileSync(path.join(__dirname, "..", rel), "utf-8");

const PAGE_ROOTS = [
  "components/admin/user-management.tsx",
  "components/admin/attendance-rekap-table.tsx",
  "components/admin/monitoring-daerah-board.tsx",
  "components/admin/monitoring-daerah-detail.tsx",
  "components/admin/content-manager.tsx",
  "components/admin/rundown-manager.tsx",
  "components/admin/dresscode-manager.tsx",
  "components/admin/facility-explore-manager.tsx",
  "components/admin/room-occupants.tsx",
  "components/admin/session-manager.tsx",
  "components/admin/tenant-manager.tsx",
  "components/admin/notula-form.tsx",
  "components/admin/event-settings-form.tsx",
  "app/(admin)/dashboard/page.tsx",
  "app/(admin)/scan-absen/page.tsx",
];

describe("gerak seragam dashboard admin", () => {
  it("layout admin memakai Lenis, template memberi fade antar rute", () => {
    expect(read("app/(admin)/layout.tsx")).toContain("<AdminSmoothScroll>");
    expect(read("app/(admin)/template.tsx")).toContain("AdminRouteFade");
  });

  it("semua halaman admin memakai AdminPage sebagai akar konten", () => {
    for (const file of PAGE_ROOTS) {
      expect(read(file), file).toContain("<AdminPage");
    }
  });

  it("satu token easing/durasi, hormat reduced-motion, dan Lenis berhenti saat scroll terkunci", () => {
    const motion = read("components/motion/admin-motion.tsx");
    expect(motion).toContain("ADMIN_EASE");
    expect(motion).toContain("useReducedMotion");
    expect(motion).toContain("allowNestedScroll: true");
    expect(motion).toContain("lenis.stop()");
  });

  it("beranda dan situs publik tidak memakai gerak admin", () => {
    for (const file of ["app/(site)/layout.tsx", "app/(site)/page.tsx", "components/rakernas/hero.tsx"]) {
      expect(read(file), file).not.toContain("admin-motion");
    }
  });

  it("dropdown header admin tidak memicu kolisi scroll-lock dengan Lenis dan sticky header", () => {
    const adminHeader = read("components/admin/admin-header.tsx");
    expect(adminHeader).toContain("<DropdownMenu modal={false}>");
    expect(adminHeader).toContain('positionMethod="fixed"');

    const tenantSwitcher = read("components/admin/tenant-switcher.tsx");
    expect(tenantSwitcher).toContain("modal={false}");
    expect(tenantSwitcher).toContain('positionMethod="fixed"');

    const dropdownMenu = read("components/ui/dropdown-menu.tsx");
    expect(dropdownMenu).toContain("positionMethod={positionMethod}");

    const globalsCss = read("app/globals.css");
    expect(globalsCss).toContain('html.lenis:not(.lenis-autoToggle).lenis-stopped:has(> body[style*="overflow"])');
    expect(globalsCss).toContain("overflow: visible;");
  });
});
