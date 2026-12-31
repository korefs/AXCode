import { ConnectionOnboarding } from "@t3tools/client-runtime/connection";
import { useMessages } from "gt-react";
import { ChevronRightIcon, ExternalLinkIcon } from "lucide-react";

import { InlineButton } from "../ui/button";

export function TailscalePairingGuide() {
  const m = useMessages();
  const guide = ConnectionOnboarding.tailscaleGuide;
  return (
    <details className="group/guide text-xs text-muted-foreground">
      <summary className="flex min-h-9 cursor-pointer list-none items-center gap-1.5 rounded-md font-medium text-foreground outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        <ChevronRightIcon aria-hidden className="size-3 group-open/guide:rotate-90" />
        {m(guide.title)}
      </summary>
      <div className="space-y-2 pb-3 pl-4.5">
        <ol className="list-decimal space-y-1.5 pl-3.5 leading-relaxed">
          {guide.steps.map((step) => (
            <li key={step}>{m(step)}</li>
          ))}
        </ol>
        <InlineButton render={<a href={guide.url} target="_blank" rel="noreferrer noopener" />}>
          {m(guide.download)}
          <ExternalLinkIcon aria-hidden className="size-3" />
        </InlineButton>
      </div>
    </details>
  );
}
