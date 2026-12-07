import { describe, it, expect } from "vitest";
import { readFilters, toApiQuery, hasActiveFilters } from "./shopFilters";

const params = (query) => new URLSearchParams(query);

describe("shop filters in the URL", () => {
  it("reads valid filters from the address bar", () => {
    expect(readFilters(params("search=%20fern%20&category=indoor&price=80-100&sort=price-asc"))).toEqual({
      search: "fern",
      category: "indoor",
      price: "80-100",
      sort: "price-asc",
    });
  });

  it("ignores unknown values and defaults the sort to featured", () => {
    expect(readFilters(params("category=moon&price=free&sort=random"))).toEqual({
      search: "",
      category: "",
      price: "",
      sort: "featured",
    });
  });

  it("turns a price band into min/max prices for the API", () => {
    expect(toApiQuery({ search: "", category: "", price: "under-80", sort: "featured" })).toEqual({
      search: "",
      category: "",
      sort: "",
      minPrice: undefined,
      maxPrice: 79.99,
    });
    expect(toApiQuery({ search: "rose", category: "outdoor", price: "over-100", sort: "name" })).toMatchObject({
      search: "rose",
      category: "outdoor",
      sort: "name",
      minPrice: 100.01,
    });
  });

  it("knows when any filter is switched on", () => {
    expect(hasActiveFilters({ search: "", category: "", price: "", sort: "price-desc" })).toBe(false);
    expect(hasActiveFilters({ search: "", category: "indoor", price: "" })).toBe(true);
  });
});
