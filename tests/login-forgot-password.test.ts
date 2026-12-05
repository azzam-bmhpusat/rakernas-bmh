import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

describe("Halaman login — bantuan lupa password", () => {
  const content = fs.readFileSync(path.join(__dirname, "../app/(site)/login/page.tsx"), "utf-8");

  it("menampilkan keterangan lupa password dengan tautan Hubungi panitia", () => {
    expect(content).toContain("Peserta lupa password?");
    expect(content).toContain("Hubungi panitia");
  });

  it("tautan mengikuti footer_url event settings dan membuka tab baru", () => {
    expect(content).toContain("getEventSettings()");
    expect(content).toContain("href={footerUrl}");
    expect(content).toContain('rel="noopener noreferrer"');
  });
});
