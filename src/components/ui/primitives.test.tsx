// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { Icon } from "./Icon";
import { QuantityStepper } from "./QuantityStepper";
import { Dialog } from "./Dialog";
import { ToastProvider, useToast } from "./Toast";

describe("Icon", () => {
  it("is hidden from assistive tech unless labelled", () => {
    const { container, rerender } = render(<Icon name="search" />);
    expect(container.querySelector("span")).toHaveAttribute("aria-hidden", "true");
    rerender(<Icon name="search" label="Search" />);
    expect(screen.getByRole("img", { name: "Search" })).toBeInTheDocument();
  });
});

describe("QuantityStepper", () => {
  function Harness({ max = 3 }: { max?: number }) {
    const [v, setV] = useState(0);
    return <QuantityStepper label="VIP Pass" value={v} max={max} onChange={setV} />;
  }

  it("announces its value and respects bounds", async () => {
    const user = userEvent.setup();
    render(<Harness max={2} />);
    const dec = screen.getByRole("button", { name: "Remove one VIP Pass" });
    const inc = screen.getByRole("button", { name: "Add one VIP Pass" });
    expect(dec).toBeDisabled();
    await user.click(inc);
    await user.click(inc);
    expect(screen.getByRole("status")).toHaveTextContent("2");
    expect(inc).toBeDisabled();
    await user.click(dec);
    expect(screen.getByRole("status")).toHaveTextContent("1");
  });
});

describe("Dialog", () => {
  it("is labelled, focuses inside, and closes on Escape", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(
      <Dialog open title="Ticket QR" onClose={onClose}>
        <button>Inside</button>
      </Dialog>
    );
    const dialog = screen.getByRole("dialog", { name: "Ticket QR" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog.contains(document.activeElement)).toBe(true);
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalled();
  });

  it("traps Tab focus inside", async () => {
    const user = userEvent.setup();
    render(
      <>
        <button>Outside</button>
        <Dialog open title="Trap" onClose={() => {}}>
          <button>First</button>
          <button>Last</button>
        </Dialog>
      </>
    );
    for (let i = 0; i < 5; i++) {
      await user.tab();
      expect(screen.getByRole("dialog").contains(document.activeElement)).toBe(true);
    }
  });

  it("renders nothing when closed", () => {
    render(
      <Dialog open={false} title="x" onClose={() => {}}>
        hi
      </Dialog>
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("Toast", () => {
  function Trigger() {
    const toast = useToast();
    return <button onClick={() => toast.show("Saved!", "success")}>go</button>;
  }
  it("announces messages in a polite live region", async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>
    );
    await user.click(screen.getByText("go"));
    expect(screen.getByRole("status")).toHaveTextContent("Saved!");
  });
});
