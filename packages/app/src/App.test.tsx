import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { App } from "./App.tsx";

test("renders the shell and reacts to a click", () => {
  render(<App />);

  expect(screen.getByRole("heading", { name: "Momentum" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Language: en" }));
  expect(screen.getByRole("button", { name: "Language: ru" })).toBeTruthy();
});
