import { describe, expect, it } from "vitest";
import { parseFavorites, toggleFavorite } from "./favorites";

describe("favorites", () => {
  it("toggles ids on and off without duplicates", () => {
    let favs = toggleFavorite([], "neon");
    favs = toggleFavorite(favs, "glass");
    expect(favs).toEqual(["neon", "glass"]);
    expect(toggleFavorite(favs, "neon")).toEqual(["glass"]);
  });

  it("caps the list to stay within storage limits", () => {
    let favs: string[] = [];
    for (let i = 0; i < 250; i++) favs = toggleFavorite(favs, `e${i}`);
    expect(favs).toHaveLength(200);
    expect(favs[favs.length - 1]).toBe("e249");
  });

  it("parses stored values defensively", () => {
    expect(parseFavorites(null)).toEqual([]);
    expect(parseFavorites("{bad")).toEqual([]);
    expect(parseFavorites('{"a":1}')).toEqual([]);
    expect(parseFavorites('["a", 2, "b", "a"]')).toEqual(["a", "b"]);
  });
});
