import { CHAT_WIDTH_LABELS } from "@t3tools/client-runtime/chat-width";
import { ChatWidth } from "@t3tools/contracts/settings";
import { useGT, useMessages } from "gt-react";
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "../ui/select";

export function ChatWidthPicker({
  label,
  value,
  onChange,
  defaultWidth,
  onInherit,
  disabled,
}: {
  label: string;
  value: ChatWidth | null;
  onChange: (width: ChatWidth) => void;
  defaultWidth: ChatWidth;
  onInherit?: () => void;
  disabled?: boolean;
}) {
  const gt = useGT();
  const m = useMessages();
  const inheritLabel = gt`Default (${{ mode: m(CHAT_WIDTH_LABELS[defaultWidth]) }})`;
  return (
    <Select<ChatWidth | "inherit">
      value={value ?? "inherit"}
      disabled={disabled}
      onValueChange={(next) => {
        if (next === "inherit") onInherit?.();
        else if (next) onChange(next);
      }}
    >
      <SelectTrigger size="sm" className="w-full min-w-0" aria-label={label}>
        <SelectValue>{value ? m(CHAT_WIDTH_LABELS[value]) : inheritLabel}</SelectValue>
      </SelectTrigger>
      <SelectPopup align="end" alignItemWithTrigger={false}>
        {onInherit && <SelectItem value="inherit">{inheritLabel}</SelectItem>}
        {ChatWidth.literals.map((width) => (
          <SelectItem key={width} value={width}>
            {m(CHAT_WIDTH_LABELS[width])}
            {!onInherit && defaultWidth === width ? ` ${gt`(default)`}` : ""}
          </SelectItem>
        ))}
      </SelectPopup>
    </Select>
  );
}
