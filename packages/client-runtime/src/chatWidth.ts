import { msg, type Msg } from "gt-i18n";
import type { ScopedThreadRef } from "@t3tools/contracts";
import { ChatWidth, type ConversationWidths } from "@t3tools/contracts/settings";
import { scopedThreadKey } from "./environment/scoped.ts";

export const CHAT_WIDTH_LABELS = {
  comfortable: msg("Comfortable"),
  wide: msg("Wide"),
  full: msg({ context: "chat width" })`Full`,
} satisfies Record<ChatWidth, string | Msg>;

export const CHAT_WIDTH_CHOICES = ChatWidth.literals.map((id) => ({
  id,
  label: CHAT_WIDTH_LABELS[id],
}));

export function getBotChatWidth(settings: ConversationWidths, bot: ScopedThreadRef) {
  return settings.botChatWidthOverrides[scopedThreadKey(bot)] ?? null;
}

export function resolveChatWidth(settings: ConversationWidths, bot: ScopedThreadRef | null) {
  return bot ? (getBotChatWidth(settings, bot) ?? settings.botChatWidth) : settings.chatWidth;
}

export function setBotChatWidth(
  settings: ConversationWidths,
  bot: ScopedThreadRef,
  width: ChatWidth | null,
) {
  const key = scopedThreadKey(bot);
  const overrides = { ...settings.botChatWidthOverrides };
  if (width === null) delete overrides[key];
  else overrides[key] = width;
  return overrides;
}

export function mobileConversationMaxWidth(width: ChatWidth, comfortableWidth: number | undefined) {
  return width === "comfortable" ? comfortableWidth : width === "wide" ? 1152 : undefined;
}

export function botWidthOptions(
  settings: ConversationWidths,
  selected: ChatWidth | null,
  m: (label: string | Msg) => string,
) {
  const choices = [
    {
      id: "inherit",
      width: null,
      title: m(msg`Default (${{ mode: m(CHAT_WIDTH_LABELS[settings.botChatWidth]) }})`),
    },
    ...CHAT_WIDTH_CHOICES.map(({ id, label }) => ({ id, width: id, title: m(label) })),
  ].map((item) => ({ ...item, selected: item.width === selected }));
  return {
    choices,
    title: choices.find((choice) => choice.selected)!.title,
  };
}
