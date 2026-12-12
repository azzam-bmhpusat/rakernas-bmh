import { describe, expect, it } from "vitest";
import { keyForHref, navPathFor, resolveSpyKey } from "@/lib/nav-active-key";

describe("keyForHref", () => {
  it("memetakan href menu dan hash ke kunci", () => {
    expect(keyForHref("/")).toBe("beranda");
    expect(keyForHref("#top")).toBe("beranda");
    expect(keyForHref("#rundown")).toBe("rundown");
    expect(keyForHref("/#rundown")).toBe("rundown");
    expect(keyForHref("#dresscode")).toBe("dresscode");
    expect(keyForHref("/informasi-kamar-hotel")).toBe("kamar-hotel");
    expect(keyForHref("/peraturan-acara")).toBe("peraturan-acara");
    expect(keyForHref("/publikasi/notula-rapat")).toBe("publikasi");
    expect(keyForHref("/profile")).toBe("profile");
    expect(keyForHref("")).toBeNull();
  });
});

describe("navPathFor", () => {
  it("di /login memakai halaman tujuan ?next=", () => {
    expect(keyForHref(navPathFor("/login", "/#rundown"))).toBe("rundown");
    expect(keyForHref(navPathFor("/login", "/informasi-kamar-hotel"))).toBe("kamar-hotel");
    expect(keyForHref(navPathFor("/login", "/publikasi/foto-galeri-kegiatan"))).toBe("publikasi");
    expect(keyForHref(navPathFor("/login", "/publikasi/materi-presentasi-rakernas"))).toBe("publikasi");
    expect(keyForHref(navPathFor("/login", "/publikasi/notula-rapat"))).toBe("publikasi");
  });
  it("/login tanpa next tidak mengaktifkan menu; halaman lain memakai pathname", () => {
    expect(keyForHref(navPathFor("/login", null))).toBeNull();
    expect(navPathFor("/profile", "/publikasi/notula-rapat")).toBe("/profile");
  });
});

describe("resolveSpyKey", () => {
  it("section yang terlihat menang", () => {
    expect(resolveSpyKey({ sectionKey: "dresscode", scrollY: 0, previous: "beranda" })).toBe("dresscode");
  });
  it("Beranda hanya di dekat paling atas", () => {
    expect(resolveSpyKey({ sectionKey: null, scrollY: 10, previous: "rundown" })).toBe("beranda");
  });
  it("celah antar section mempertahankan kunci sebelumnya", () => {
    expect(resolveSpyKey({ sectionKey: null, scrollY: 900, previous: "rundown" })).toBe("rundown");
  });
});
