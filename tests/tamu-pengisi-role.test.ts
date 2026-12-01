import { describe, expect, it } from "vitest";
import { hasSiteWideAccess, ROLE_LABEL, toUserRole, USER_ROLES } from "@/lib/user-schema";

describe("role tamu undangan & pengisi acara", () => {
  it("dikenali dengan label yang benar", () => {
    expect(USER_ROLES).toContain("tamu_undangan");
    expect(USER_ROLES).toContain("pengisi_acara");
    expect(toUserRole("tamu_undangan")).toBe("tamu_undangan");
    expect(toUserRole("pengisi_acara")).toBe("pengisi_acara");
    expect(ROLE_LABEL.tamu_undangan).toBe("Tamu Undangan");
    expect(ROLE_LABEL.pengisi_acara).toBe("Pengisi Acara");
  });

  it("punya akses situs seperti direksi & pengurus", () => {
    expect(hasSiteWideAccess("tamu_undangan")).toBe(true);
    expect(hasSiteWideAccess("pengisi_acara")).toBe(true);
  });
});
