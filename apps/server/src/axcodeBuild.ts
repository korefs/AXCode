declare const __AXCODE_CONNECT_CLI__: boolean;

export const isAxcodeCli = typeof __AXCODE_CONNECT_CLI__ !== "undefined" && __AXCODE_CONNECT_CLI__;
export const cliName = isAxcodeCli ? "axcode" : "t3";
