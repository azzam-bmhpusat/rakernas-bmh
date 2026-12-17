import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Menjaga patches/next+*.patch: tanpa ini hash URL menumpuk (/daerah#top#dresscode).
describe("patch Next: cache rute tanpa hash", () => {
  it.each(["dist/client", "dist/esm/client"])("%s", (dist) => {
    const source = readFileSync(
      `node_modules/next/${dist}/components/router-reducer/create-initial-router-state.js`,
      "utf8",
    );
    const call = source.split("\n").find((line) => /discoverKnownRoute\)?\(Date\.now\(\)/.test(line));
    expect(call).toContain("(location, false)");
  });
});
