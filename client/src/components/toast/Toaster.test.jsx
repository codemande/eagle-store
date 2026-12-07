import { describe, it, expect } from "vitest";
import { render, screen, act, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import Toaster from "./Toaster";
import { useToastQueue } from "./useToastQueue";

let queue;
function Harness() {
  queue = useToastQueue();
  return <Toaster toasts={queue.toasts} onDismiss={queue.dismiss} onRemove={queue.remove} />;
}

const setup = () =>
  render(
    <MemoryRouter>
      <Harness />
    </MemoryRouter>
  );

describe("toasts", () => {
  it("announces success politely and errors as alerts", () => {
    setup();
    act(() => {
      queue.show("Added to cart", "success");
      queue.show("Payment failed", { type: "error", title: "Oops" });
    });
    expect(screen.getByRole("status")).toHaveTextContent("Added to cart");
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Oops");
    expect(alert).toHaveTextContent("Payment failed");
    expect(screen.getByRole("region", { name: /notifications/i })).toBeInTheDocument();
  });

  it("treats an unknown type as info and ignores empty messages", () => {
    setup();
    let emptyId;
    act(() => {
      queue.show("Hello", "sparkly");
      emptyId = queue.show("");
    });
    expect(emptyId).toBeNull();
    expect(queue.toasts).toHaveLength(1);
    expect(queue.toasts[0].type).toBe("info");
  });

  it("shows at most three at once and does not stack duplicates", () => {
    setup();
    act(() => {
      queue.show("Same message");
      queue.show("Same message");
    });
    expect(queue.toasts.filter((t) => !t.leaving)).toHaveLength(1);

    act(() => {
      for (const n of [1, 2, 3, 4]) queue.show(`Message ${n}`);
    });
    expect(queue.toasts.filter((t) => !t.leaving)).toHaveLength(3);
  });

  it("can be dismissed with the close button or Escape", async () => {
    const user = userEvent.setup();
    setup();
    act(() => {
      queue.show("First", { duration: 0 });
      queue.show("Second", { duration: 0 });
    });
    const [newest] = screen.getAllByRole("button", { name: "Dismiss notification" });
    await user.click(newest);
    expect(queue.toasts.find((t) => t.message === "Second").leaving).toBe(true);

    const closeFirst = screen.getAllByRole("button", { name: "Dismiss notification" })[1];
    fireEvent.keyDown(closeFirst, { key: "Escape" });
    expect(queue.toasts.find((t) => t.message === "First").leaving).toBe(true);
  });

  it("renders an action link that closes the toast", async () => {
    const user = userEvent.setup();
    setup();
    act(() => {
      queue.show("Saved to wishlist", { type: "success", action: { to: "/wishlist", label: "View wishlist" } });
    });
    const link = screen.getByRole("link", { name: "View wishlist" });
    expect(link).toHaveAttribute("href", "/wishlist");
    await user.click(link);
    expect(queue.toasts[0].leaving).toBe(true);
  });
});
