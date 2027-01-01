declare const __AXCODE_CONNECT_CLI__: boolean;

export const isAxcodeCli = typeof __AXCODE_CONNECT_CLI__ !== "undefined" && __AXCODE_CONNECT_CLI__;
export const cliName = "axcode";
/** The command's name in installs from before the rename; launchers and services with it keep working. */
export const legacyCliName = "t3";
