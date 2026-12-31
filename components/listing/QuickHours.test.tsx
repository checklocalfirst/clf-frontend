// @vitest-environment jsdom
import { useState } from "react";
import { afterEach, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { EMPTY_QUICK_HOURS, type QuickHoursValue } from "@/lib/listing/quickHours";
import QuickHours from "./QuickHours";

afterEach(cleanup);

it("offers different hours from the start, and a day set on its own keeps its times", () => {
  let latest: QuickHoursValue = EMPTY_QUICK_HOURS;
  function Form() {
    const [value, setValue] = useState(EMPTY_QUICK_HOURS);
    latest = value;
    return <QuickHours value={value} onChange={setValue} field={{ id: "hours" }} />;
  }
  render(<Form />);
  expect(screen.getByText("Different hours on some days?")).toBeTruthy(); // before anything is filled in

  const set = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
  set("Open", "10:00");
  set("Close", "18:00");
  fireEvent.click(screen.getByRole("button", { name: "Saturday" }));
  fireEvent.click(screen.getByLabelText("Sunday open")); // switched on in the list: starts with the usual times
  expect(latest.week.sunday).toMatchObject({ closed: false, open: "10:00", close: "18:00" });
  set("Sunday opening time", "11:00");
  set("Sunday closing time", "17:00");
  set("Close", "19:00");
  expect(latest.week.saturday).toMatchObject({ open: "10:00", close: "19:00" });
  expect(latest.week.sunday).toMatchObject({ closed: false, open: "11:00", close: "17:00" });
});
