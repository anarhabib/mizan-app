import { afterEach, describe, expect, it, vi } from "vitest";
import { catalogUrl, qrFileName, qrModules, qrPath, qrSvg } from "./qr";

// A finder pattern: 7x7 dark ring, light ring, 3x3 dark centre.
function isFinder(modules: boolean[][], top: number, left: number) {
  for (let y = 0; y < 7; y++)
    for (let x = 0; x < 7; x++) {
      const ring = y === 0 || y === 6 || x === 0 || x === 6;
      const centre = y >= 2 && y <= 4 && x >= 2 && x <= 4;
      if (modules[top + y]![left + x] !== (ring || centre)) return false;
    }
  return true;
}

describe("QR helper", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("builds a valid square code with quiet zone and three finder patterns", () => {
    const modules = qrModules("https://catalog.example/qizil-ev");
    const size = modules.length;
    const inner = size - 8;
    expect((inner - 17) % 4).toBe(0);
    expect(modules.every((row) => row.length === size)).toBe(true);
    expect(modules[0]!.some(Boolean)).toBe(false);
    expect(modules.every((row) => !row[0] && !row[size - 1])).toBe(true);
    expect(isFinder(modules, 4, 4)).toBe(true);
    expect(isFinder(modules, 4, size - 11)).toBe(true);
    expect(isFinder(modules, size - 11, 4)).toBe(true);
  });

  it("draws one path module per dark cell and a standalone SVG", () => {
    const modules = qrModules("x");
    const dark = modules.flat().filter(Boolean).length;
    expect(qrPath(modules).match(/M/g)).toHaveLength(dark);
    const svg = qrSvg("x");
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).toContain('fill="#fff"');
  });

  it("uses ASCII file names", () => {
    expect(qrFileName("Qızıl Ev Zərgərlik", "png")).toBe(
      "qizil-ev-zergerlik-qr.png",
    );
    expect(qrFileName("Zümrüd daşlı üzük", "png")).toBe(
      "zumrud-dasli-uzuk-qr.png",
    );
    expect(qrFileName("Кольцо", "svg")).toBe("catalog-qr.svg");
  });

  it("builds catalog links only when the catalog origin is configured", () => {
    vi.stubEnv("VITE_CATALOG_ORIGIN", "");
    expect(catalogUrl("/a")).toBeUndefined();
    vi.stubEnv("VITE_CATALOG_ORIGIN", "https://catalog.example/");
    expect(catalogUrl("/qizil-ev/p/1")).toBe(
      "https://catalog.example/qizil-ev/p/1",
    );
  });
});
