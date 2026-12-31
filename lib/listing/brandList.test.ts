import { describe, expect, it } from "vitest";
import { brandNames, decodeText, fileProblem, mergeBrands, readBrandTable } from "./brandList";

const names = (text: string) => brandNames(readBrandTable(text));

describe("brandNames", () => {
  it("reads a pasted list, on lines or with commas", () => {
    expect(names("Acme, Fable, acme,\n Juniper  Co. ")).toEqual(["Acme", "Fable", "Juniper Co."]);
    expect(names("Acme\r\nFable\r\n\r\n")).toEqual(["Acme", "Fable"]);
    expect(names("Brand\nAcme")).toEqual(["Acme"]);
  });

  it("finds the brand column of a product export", () => {
    const shopify = '\uFEFFHandle,Title,Vendor,Price\nmug,"Mug, blue",Acme,12\ncup,Cup,"The ""Good"" Cup",9\nbowl,Bowl,Acme,20\n';
    expect(names(shopify)).toEqual(["Acme", 'The "Good" Cup']);
    expect(names("Item\tBrand\nMug\tAcme\nCup\tFable")).toEqual(["Acme", "Fable"]);
    expect(names("SKU;Brand\n1;Acme\n2;Fable")).toEqual(["Acme", "Fable"]);
  });

  it("lets another column be picked", () => {
    const table = readBrandTable("Code,Who\n11,Acme\n12,Fable");
    expect(table.headers).toEqual(["Code", "Who"]);
    expect(brandNames(table)).toEqual([]);
    expect(brandNames({ ...table, column: 1 })).toEqual(["Acme", "Fable"]);
  });

  it("handles nothing, and names too long to save", () => {
    expect(names("")).toEqual([]);
    expect(names(`${"x".repeat(101)}\nAcme`)).toEqual(["Acme"]);
  });
});

it("doesn't add a name twice", () => {
  expect(mergeBrands(["Acme"], ["ACME", "Fable"])).toEqual(["Acme", "Fable"]);
});

it("says what to do with a file it can't read", () => {
  expect(fileProblem({ name: "Brands.xlsx", size: 1 })).toMatch(/paste/);
  expect(fileProblem({ name: "brands.pdf", size: 1 })).toMatch(/CSV/);
  expect(fileProblem({ name: "brands.CSV", size: 1 })).toBeNull();
});

it("keeps accents from an Excel file", () => {
  expect(decodeText(new Uint8Array([0x43, 0x61, 0x66, 0xe9]).buffer)).toBe("Café");
  expect(decodeText(new TextEncoder().encode("Café").buffer as ArrayBuffer)).toBe("Café");
});
