import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  heicTo: vi.fn(),
  isHeic: vi.fn(),
  createImageBitmap: vi.fn(),
  webpSize: { value: 500 },
}));

vi.mock("heic-to", () => ({ heicTo: mocks.heicTo, isHeic: mocks.isHeic }));

import { IMAGE_ACCEPT, UNREADABLE_IMAGE, decodeImage, shrinkImage } from "@/lib/shrink-image";

const bitmap = () => ({ width: 4000, height: 3000, close: vi.fn() });
const file = (name: string, type: string, size = 1000) => new File([new Uint8Array(size)], name, { type });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.webpSize.value = 500;
  vi.stubGlobal("createImageBitmap", mocks.createImageBitmap);
  vi.stubGlobal("document", {
    createElement: () => ({
      width: 0,
      height: 0,
      getContext: () => ({ drawImage: vi.fn() }),
      toBlob: (cb: (b: Blob) => void, type: string) => cb(new Blob([new Uint8Array(mocks.webpSize.value)], { type })),
    }),
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("decodeImage", () => {
  it("JPEG dibaca langsung oleh browser tanpa memuat libheif", async () => {
    const b = bitmap();
    mocks.createImageBitmap.mockResolvedValue(b);
    await expect(decodeImage(file("a.jpg", "image/jpeg"))).resolves.toBe(b);
    expect(mocks.heicTo).not.toHaveBeenCalled();
    expect(mocks.isHeic).not.toHaveBeenCalled();
  });

  it(".heic dengan MIME kosong (Chrome Windows) dibaca lewat heic-to", async () => {
    const b = bitmap();
    mocks.createImageBitmap.mockRejectedValue(new Error("no decoder"));
    mocks.heicTo.mockResolvedValue(b);
    const f = file("IMG_0001.HEIC", "");
    await expect(decodeImage(f)).resolves.toBe(b);
    expect(mocks.heicTo).toHaveBeenCalledWith({ blob: f, type: "bitmap" });
  });

  it("HEIC yang bisa dibaca Safari tidak memuat libheif", async () => {
    const b = bitmap();
    mocks.createImageBitmap.mockResolvedValue(b);
    await expect(decodeImage(file("a.heic", "image/heic"))).resolves.toBe(b);
    expect(mocks.heicTo).not.toHaveBeenCalled();
  });

  it("HEIC tanpa label dikenali dari isinya (isHeic)", async () => {
    const b = bitmap();
    mocks.createImageBitmap.mockRejectedValue(new Error("no decoder"));
    mocks.isHeic.mockResolvedValue(true);
    mocks.heicTo.mockResolvedValue(b);
    await expect(decodeImage(file("foto", "application/octet-stream"))).resolves.toBe(b);
  });

  it("format yang tidak bisa dibaca (RAW) memberi pesan jelas", async () => {
    mocks.createImageBitmap.mockRejectedValue(new Error("no decoder"));
    mocks.isHeic.mockResolvedValue(false);
    await expect(decodeImage(file("a.dng", "image/x-adobe-dng"))).rejects.toThrow(UNREADABLE_IMAGE);
    expect(mocks.heicTo).not.toHaveBeenCalled();
  });
});

describe("shrinkImage", () => {
  it("HEIC selalu dikirim sebagai WebP", async () => {
    mocks.createImageBitmap.mockRejectedValue(new Error("no decoder"));
    mocks.heicTo.mockResolvedValue(bitmap());
    const out = await shrinkImage(file("a.heic", "image/heic", 3_000_000));
    expect(out.type).toBe("image/webp");
    expect(out.name).toBe("foto.webp");
  });

  it("GIF/BMP tetap diubah ke WebP walau hasilnya lebih besar", async () => {
    mocks.createImageBitmap.mockResolvedValue(bitmap());
    mocks.webpSize.value = 5000;
    for (const type of ["image/gif", "image/bmp"]) {
      const out = await shrinkImage(file("a", type, 1000));
      expect(out.type).toBe("image/webp");
    }
  });

  it("JPEG kecil dipertahankan bila WebP tidak lebih kecil", async () => {
    mocks.createImageBitmap.mockResolvedValue(bitmap());
    mocks.webpSize.value = 5000;
    const f = file("a.jpg", "image/jpeg", 1000);
    await expect(shrinkImage(f)).resolves.toBe(f);
  });

  it("accept memuat HEIC/HEIF agar terlihat di file picker", () => {
    expect(IMAGE_ACCEPT).toBe("image/*,.heic,.heif");
  });

  it("preset targetMaxBytes menurunkan kualitas bertahap agar file tetap ringan", async () => {
    mocks.createImageBitmap.mockResolvedValue(bitmap());
    const canvas = {
      width: 0,
      height: 0,
      getContext: () => ({ drawImage: vi.fn() }),
      toBlob: vi.fn((cb: (b: Blob) => void, type: string, q?: number) => {
        const bytes = q && q >= 0.7 ? 350_000 : 120_000;
        cb(new Blob([new Uint8Array(bytes)], { type }));
      }),
    };
    vi.stubGlobal("document", { createElement: () => canvas });

    const out = await shrinkImage(file("photo.jpg", "image/jpeg", 2_000_000), "facility", {
      maxSide: 960,
      quality: 0.78,
      targetMaxBytes: 220 * 1024,
      maxBytes: 1024 * 1024,
    });
    expect(canvas.width).toBe(960);
    expect(canvas.height).toBe(720);
    expect(out.size).toBe(120_000);
    expect(out.type).toBe("image/webp");
    expect(canvas.toBlob).toHaveBeenCalledTimes(2);
  });
});
