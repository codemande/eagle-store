import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import ToastCard from "./ToastCard";

describe("ToastCard actions", () => {
  it("renders a link action for { label, to }", () => {
    render(
      <MemoryRouter>
        <ToastCard title="Added" action={{ label: "View cart", to: "/cart" }} />
      </MemoryRouter>
    );
    expect(screen.getByRole("link", { name: "View cart" })).toHaveAttribute("href", "/cart");
  });

  it("renders a button action for { label, onClick } and closes after it", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const onAction = vi.fn();
    render(
      <MemoryRouter>
        <ToastCard title="Removed" action={{ label: "Undo", onClick }} onAction={onAction} />
      </MemoryRouter>
    );
    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});
