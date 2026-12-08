import { describe, expect, it } from "vitest";
import { parseTablePagination } from "@/lib/table-pagination";

describe("table pagination query parsing", () => {
  it("uses supported page sizes and positive page numbers", () => {
    expect(parseTablePagination({ page: "3", pageSize: "50" })).toEqual({
      page: 3,
      pageSize: 50,
    });
  });

  it("falls back for malformed or unsupported query values", () => {
    expect(parseTablePagination({ page: "2abc", pageSize: "15" })).toEqual({
      page: 1,
      pageSize: 10,
    });
  });

  it("rejects zero and negative page numbers", () => {
    expect(parseTablePagination({ page: "-1", pageSize: "10" })).toEqual({
      page: 1,
      pageSize: 10,
    });
  });
});
