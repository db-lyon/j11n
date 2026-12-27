// @vitest-environment jsdom
import { it, expect, afterEach } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { createRegister } from "../src/index.js";
import { createReact } from "../src/react.js";
import demo from "../examples/demo/register.ts";

const { RegisterProvider, Message, useVoice, useLevelPicker } = createReact(createRegister(demo));
const vars = {
  source: "Shopify",
  since: 0,
  job: "shopify_orders_load",
  error: "401",
  affected: ["fct_orders", "stg_shopify__orders"],
} as const;
const message = <Message id="load.failed" vars={vars} />;
afterEach(cleanup);
it("reveals merged ids by keyboard, click and hover", async () => {
  const user = userEvent.setup();
  const view = render(<RegisterProvider level="plain">{message}</RegisterProvider>);
  const button = screen.getByRole("button");
  expect(button.textContent).toBe("your orders report");
  await user.tab();
  expect(button.textContent).toContain("fct_orders, stg_shopify__orders");
  await user.keyboard("{Escape}");
  expect(button.textContent).toBe("your orders report");
  await user.keyboard("{Enter}");
  expect(button.getAttribute("aria-expanded")).toBe("true");
  await user.tab();
  await user.hover(button);
  expect(button.textContent).toContain("fct_orders");
  await user.unhover(button);
  await user.click(button);
  expect(button.textContent).toContain("fct_orders");
  view.rerender(<RegisterProvider level="technical">{message}</RegisterProvider>);
  expect(screen.queryByRole("button")).toBeNull();
});
function Picker() {
  const v = useVoice();
  const { inputProps } = useLevelPicker({
    value: v.level,
    onChange: () => {},
    sample: (x) => x.t("load.failed", vars),
  });
  return <input {...inputProps} />;
}
it("switches the controlled language", () => {
  const children = (
    <>
      <Picker />
      {message}
    </>
  );
  const view = render(<RegisterProvider level="plain">{children}</RegisterProvider>);
  expect(screen.getByRole("slider").getAttribute("aria-valuetext")).toBe("Not technical");
  view.rerender(
    <RegisterProvider
      level="plain"
      translation={{
        locale: "es",
        source: (id) =>
          id.endsWith(".label") ? "Básico" : id.startsWith("messages.") ? "Hola" : undefined,
      }}
    >
      {children}
    </RegisterProvider>,
  );
  expect(screen.getByRole("slider").getAttribute("aria-valuetext")).toBe("Básico");
  screen.getByText("Hola");
});
it("supports server rendering and diagnoses missing providers", () => {
  expect(renderToString(<RegisterProvider level="plain">{message}</RegisterProvider>)).toContain(
    "your orders report",
  );
  expect(() => renderToString(<Picker />)).toThrow(/RegisterProvider/);
});
if (false) {
  // @ts-expect-error mandatory variables
  const bad = <Message id="load.failed" />;
  // @ts-expect-error invalid key
  const badKey = <Message id="other" vars={vars} />;
}
