import { T } from "gt-react";
import { CommandBlock } from "./CommandBlock";

export function InstallAxcode() {
  return (
    <>
      <p>
        <T>Install the AXCode CLI on your computer</T>
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        macOS · Linux · Windows ·{" "}
        <a
          href="https://nodejs.org/en/download"
          target="_blank"
          rel="noreferrer noopener"
          className="underline underline-offset-2 hover:text-foreground"
        >
          <T>Node.js 26 + npm</T>
        </a>
      </p>
      <CommandBlock className="mt-2" command="npm install -g https://app.axurion.co/axcode.tgz" />
    </>
  );
}
