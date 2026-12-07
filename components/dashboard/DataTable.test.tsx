// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import DataTable, { type Column } from "./DataTable";

afterEach(cleanup);

interface Row {
  id: number;
  name: string;
}

const columns: Column<Row>[] = [
  {
    key: "name",
    header: "Name",
    render: (row) => (
      <a href={`/x/${row.id}`}>
        Open<span className="sr-only"> {row.name}</span>
      </a>
    ),
  },
];

describe("DataTable", () => {
  it("is its own positioning context, so sr-only text can't widen the page", () => {
    render(<DataTable columns={columns} rows={[{ id: 1, name: "Basin Bike Repair" }]} rowKey={(row) => row.id} />);
    const scrollBox = screen.getByRole("table").parentElement!;
    // An absolutely positioned sr-only span is placed against its nearest positioned
    // ancestor; this box must be that ancestor, and it scrolls sideways itself.
    expect(scrollBox.className).toContain("relative");
    expect(scrollBox.className).toContain("overflow-x-auto");
  });

  it("shows the empty message instead of a table when there are no rows", () => {
    render(<DataTable columns={columns} rows={[]} rowKey={(row) => row.id} emptyMessage="Nothing yet." />);
    expect(screen.getByText("Nothing yet.")).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
  });
});
