type Env = Record<string, string | undefined>;

const LEGACY_PREFIX = /^(VITE_)?T3CODE_/;
const LEGACY_NAMES: Readonly<Record<string, string>> = {
  T3_SERVICE_LAUNCHER_CONTEXT: "AXCODE_SERVICE_LAUNCHER_CONTEXT",
  T3_BOOT_SERVICE_UNIT: "AXCODE_BOOT_SERVICE_UNIT",
};

/** The `AXCODE_*` name of a variable from before the rename; any other name is returned as is. */
export const currentEnvName = (name: string): string =>
  LEGACY_NAMES[name] ?? name.replace(LEGACY_PREFIX, "$1AXCODE_");

/** Moves variables from before the rename to their `AXCODE_*` names. A value already there wins. */
export function renameLegacyEnv(env: Env): void {
  for (const [name, value] of Object.entries(env)) {
    const current = currentEnvName(name);
    if (current === name) continue;
    if (env[current] === undefined && value !== undefined) env[current] = value;
    delete env[name];
  }
}

/**
 * T3 Code still uses the old names. In a shell or agent it started, they describe that app, and its
 * `T3CODE_HOME` would open its database, so AXCode drops them there.
 */
export function adoptLegacyEnv(env: Env): void {
  const startedByT3Code =
    (env.T3CODE_CLI_PATH ?? env.T3CODE_DESKTOP_HOST_SCOPE ?? env.T3CODE_THREAD_ID) !== undefined &&
    !/[\\/]\.axcode(?:[\\/]|$)/.test(env.T3CODE_HOME ?? "");
  if (startedByT3Code) {
    for (const name of Object.keys(env)) if (currentEnvName(name) !== name) delete env[name];
  } else {
    renameLegacyEnv(env);
  }
}

/** `env` with the old names too, for a process that can be a version from before the rename. */
export const withLegacyEnv = (env: Env): Env => {
  const both: Env = { ...env };
  for (const [name, value] of Object.entries(env)) {
    if (name.startsWith("AXCODE_")) both[name.replace("AXCODE_", "T3CODE_")] = value;
  }
  for (const [legacy, current] of Object.entries(LEGACY_NAMES)) {
    if (env[current] !== undefined) both[legacy] = env[current];
  }
  return both;
};
