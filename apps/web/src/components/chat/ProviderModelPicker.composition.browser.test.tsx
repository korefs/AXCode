import {
  ProviderDriverKind,
  ProviderInstanceId,
  type ModelSelection,
  type ResolvedKeybindingsConfig,
} from "@t3tools/contracts";
import { useState } from "react";
import { createPortal } from "react-dom";
import { expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import "~/index.css";

import { OwnerWindowContext } from "../../lib/ownerWindow";
import { act, render } from "../../../test/render";
import { deriveProviderInstanceEntries } from "../../providerInstances";
import { PortalContainerContext } from "../ui/portal-container";
import { ComposerModelPicker } from "./ComposerFooterControls";
import { ComposerPickerFooter } from "./ComposerModelEffort";
import { resolveRuntimeModeOption } from "./runtimeModeConfig";
import type { AgentProfileSettings } from "@t3tools/client-runtime/agent-orchestration";
import { createModelCapabilities } from "@t3tools/shared/model";

const instanceId = ProviderInstanceId.make("codex");

function Picker({
  keybindings = [],
  profiles,
}: {
  keybindings?: ResolvedKeybindingsConfig;
  profiles?: AgentProfileSettings;
}) {
  const [selection, setSelection] = useState<ModelSelection>({ instanceId, model: "original" });
  return (
    <>
      <output aria-label="Selected model">{selection.model}</output>
      <ComposerModelPicker
        multipleModelsEnabled={false}
        multipleModelSelections={null}
        onMultipleModelSelectionsChange={() => {}}
        orchestrationSettings={
          profiles ?? { agentOrchestration: null, agentOrchestrationProfiles: {} }
        }
        footer={
          <ComposerPickerFooter
            traits={null}
            runtimeMode="full-access"
            runtimeModeOptions={[resolveRuntimeModeOption("full-access")]}
            onRuntimeModeChange={() => {}}
          />
        }
        selectedModelSelection={selection}
        environmentId={null}
        activeInstanceId={instanceId}
        model={selection.model}
        lockedProvider={null}
        instanceEntries={deriveProviderInstanceEntries([
          {
            instanceId,
            driver: ProviderDriverKind.make("codex"),
            enabled: true,
            installed: true,
            version: null,
            status: "ready",
            auth: { status: "authenticated" },
            checkedAt: "2026-01-01T00:00:00.000Z",
            models: profiles
              ? ["original", "target"].map((slug) => ({
                  slug,
                  name: slug,
                  isCustom: false,
                  capabilities: createModelCapabilities({
                    optionDescriptors: [
                      {
                        id: "effort",
                        label: "Effort",
                        type: "select",
                        role: "reasoning",
                        currentValue: "medium",
                        options: [
                          { id: "medium", label: "Medium" },
                          { id: "high", label: "High" },
                        ],
                      },
                    ],
                  }),
                }))
              : [],
            slashCommands: [],
            skills: [],
          },
        ])}
        keybindings={keybindings}
        modelOptionsByInstance={
          new Map([
            [
              instanceId,
              [
                { slug: "original", name: "Original model" },
                { slug: "target", name: "Target model" },
              ],
            ],
          ])
        }
        triggerAriaLabel="Choose model"
        onProviderModelSelect={(id, model, options) =>
          setSelection(options?.selection ?? { instanceId: id, model })
        }
      />
    </>
  );
}

it("keeps the chat's single model until both roles of an empty profile are filled", async () => {
  await using screen = await render(<Picker />);
  const trigger = screen.getByRole("button", { name: /Choose model/ });
  await trigger.click();
  await page.getByRole("button", { name: "Agent orchestration" }).click();
  await expect.element(page.getByText("Choose a profile")).toBeVisible();
  await page.getByPlaceholder("Search profiles...").fill("Def");
  await page.getByRole("option", { name: "Default" }).click();
  const supervisor = page.getByRole("region", { name: "Orchestrator" });
  const executor = page.getByRole("region", { name: "Executor" });
  await supervisor.getByRole("button", { name: "Choose model" }).click();
  await page.getByRole("option", { name: /Target model/ }).click();
  await expect.element(page.getByPlaceholder("Search models...")).not.toBeInTheDocument();
  await expect
    .element(screen.getByRole("status", { name: "Selected model" }))
    .toHaveTextContent("original");
  await expect.element(page.getByRole("button", { name: "Turn off" })).not.toBeInTheDocument();
  await expect.element(page.getByText("Choose a model for each role.")).toBeVisible();
  await executor.getByRole("button", { name: "Choose model" }).click();
  await page.getByRole("option", { name: /Original model/ }).click();
  await expect.element(trigger).toHaveTextContent("Orchestrator Target model");
  await expect.element(page.getByRole("button", { name: "Turn off" })).toBeVisible();
});

it("applies saved profiles inline and keeps quick changes local when editing fallbacks", async () => {
  const original = { instanceId, model: "original" };
  const target = { instanceId, model: "target" };
  const profiles = {
    agentOrchestration: { orchestrator: [original], executor: [target] },
    agentOrchestrationProfiles: {
      fast: { name: "Fast", config: { orchestrator: [target], executor: [original, target] } },
    },
  };
  await using screen = await render(<Picker profiles={profiles} />);
  const trigger = screen.getByRole("button", { name: /Choose model/ });
  await trigger.click();
  await page.getByRole("button", { name: "Agent orchestration" }).click();
  await page.getByRole("option", { name: "Default" }).click();
  await expect.element(trigger).toHaveTextContent("Orchestrator Original model");
  await page.getByRole("option", { name: "Fast" }).click();
  await expect.element(trigger).toHaveTextContent("Orchestrator Target model");
  const supervisor = page.getByRole("region", { name: "Orchestrator" });
  const executor = page.getByRole("region", { name: "Executor" });
  await supervisor.getByRole("button", { name: /Medium/ }).click();
  await page.getByRole("menuitemradio", { name: /High/ }).click();
  await expect.element(supervisor.getByRole("button", { name: /High/ })).toBeVisible();
  await expect.element(executor.getByRole("button", { name: /Medium/ })).toBeVisible();
  await expect
    .element(page.getByRole("button", { name: "Permissions: Full access" }))
    .toBeVisible();
  await page
    .getByRole("region", { name: "Orchestrator" })
    .getByRole("button", { name: /Target model/ })
    .click();
  await page.getByRole("option", { name: /Original model/ }).click();
  await expect.element(trigger).toHaveTextContent("Orchestrator Original model");
  await page.getByRole("button", { name: "Orchestration settings" }).click();
  await expect.element(page.getByText("Fallback 1")).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  await trigger.click();
  await page.getByRole("option", { name: "Fast" }).click();
  await expect.element(trigger).toHaveTextContent("Orchestrator Target model");
});

it.each(["Turn off", "model list"])(
  "uses the first executor after reordering and exits orchestration via %s",
  async (choice) => {
    await using screen = await render(<Picker />);
    const trigger = screen.getByRole("button", { name: /Choose model/ });
    await trigger.click();
    await page.getByRole("button", { name: "Agent orchestration" }).click();
    await page.getByRole("button", { name: "Orchestration settings" }).click();
    const orchestrator = page.getByRole("region", { name: "Orchestrator" });
    const executor = page.getByRole("region", { name: "Executor" });
    const apply = page.getByRole("button", { name: "Use in this chat" });
    await orchestrator.getByRole("button", { name: "Choose model" }).click();
    await page.getByRole("option", { name: /Original model/ }).click();
    await expect.element(apply).toBeDisabled();
    await executor.getByRole("button", { name: "Choose model" }).click();
    await page.getByRole("option", { name: /Original model/ }).click();
    await executor.getByRole("button", { name: "Add fallback" }).click();
    await page.getByRole("option", { name: /Target model/ }).click();
    await executor.getByRole("button", { name: "Move up" }).last().click();
    await apply.click();
    await expect
      .element(screen.getByRole("status", { name: "Selected model" }))
      .toHaveTextContent("target");
    await expect.element(trigger).toHaveAccessibleName(/Agent orchestration/);
    await expect.element(trigger).toHaveTextContent("Orchestrator Original model");
    await trigger.click();
    if (choice === "Turn off") {
      await page.getByRole("button", { name: "Turn off" }).click();
    } else {
      await page.getByRole("button", { name: "Codex", exact: true }).click();
      await page.getByRole("option", { name: /Target model/ }).click();
    }
    await expect.element(trigger).toHaveAccessibleName("Choose model");
    await vi.waitFor(() => expect(document.body.style.overflow).not.toBe("hidden"));
  },
);

it("keeps composition keys out of model selection and dismissal", async () => {
  await using screen = await render(<Picker />);
  await page.getByRole("button", { name: "Choose model" }).click();
  const search = page.getByPlaceholder("Search models...");
  await search.fill("Target");
  await expect.element(page.getByRole("option", { name: /Target model/ })).toBeVisible();

  for (const nativeEvent of [{ isComposing: true }, { keyCode: 229 }]) {
    for (const key of ["Enter", "Escape"]) {
      const event = new KeyboardEvent("keydown", {
        key,
        ...nativeEvent,
        bubbles: true,
        cancelable: true,
      });
      await act(() => search.element().dispatchEvent(event));
      expect(event.defaultPrevented).toBe(false);
      await expect.element(search).toBeVisible();
      await expect
        .element(screen.getByRole("status", { name: "Selected model" }))
        .toHaveTextContent("original");
    }
  }

  await userEvent.keyboard("{Enter}");
  await expect.element(search).not.toBeInTheDocument();
  await expect
    .element(screen.getByRole("status", { name: "Selected model" }))
    .toHaveTextContent("target");
  await page.getByRole("button", { name: "Choose model" }).click();
  await expect.element(search).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(search).not.toBeInTheDocument();
});

it("locks background scroll on the owning pop-out window instead of the main window", async () => {
  const popout = window.open("about:blank", "", "popup,width=640,height=480");
  if (popout === null) throw new Error("expected pop-out window to open");
  using _popout = { [Symbol.dispose]: () => popout.close() };

  await using _screen = await render(
    createPortal(
      <OwnerWindowContext value={popout}>
        <PortalContainerContext value={popout.document.body}>
          <Picker />
        </PortalContainerContext>
      </OwnerWindowContext>,
      popout.document.body,
    ),
  );

  const trigger = popout.document.querySelector<HTMLButtonElement>(
    'button[aria-label="Choose model"]',
  );
  if (trigger === null) throw new Error("expected model picker trigger in pop-out");
  await act(() => trigger.click());
  const pickerContent = await vi.waitFor(() => {
    const node = popout.document.querySelector<HTMLElement>("[data-model-picker-content]");
    expect(node).not.toBeNull();
    return node!;
  });

  const PopoutWheelEvent = (popout as typeof window).WheelEvent;
  const wheel = (target: EventTarget, Wheel: typeof WheelEvent = PopoutWheelEvent) => {
    const event = new Wheel("wheel", { bubbles: true, cancelable: true, deltaY: 120 });
    target.dispatchEvent(event);
    return event.defaultPrevented;
  };

  expect(wheel(popout.document.body)).toBe(true);
  expect(popout.document.body.style.overflow).toBe("hidden");
  expect(wheel(pickerContent)).toBe(false);
  expect(wheel(document.body, WheelEvent)).toBe(false);
  expect(document.body.style.overflow).not.toBe("hidden");

  await act(() => trigger.click());
  await vi.waitFor(() =>
    expect(popout.document.querySelector("[data-model-picker-content]")).toBeNull(),
  );
  expect(wheel(popout.document.body)).toBe(false);
  expect(popout.document.body.style.overflow).toBe("");
});
