import { loadRepoEnv } from "../../../scripts/lib/public-config.ts";

interface BuildOptions {
  readonly transform?: { readonly define?: Readonly<Record<string, string>> };
}

/**
 * Dev mode outputs ESM for HMR, which leaves `import.meta.env` in the bundle, and Hermes cannot
 * parse it. Release builds strip it on their own.
 */
export default function stripImportMetaEnv(context: { readonly mode: string }) {
  const env = loadRepoEnv();
  const connect = JSON.stringify({
    relayUrl: env.T3CODE_RELAY_URL?.trim() ?? "",
    clerkPublishableKey: env.T3CODE_CLERK_PUBLISHABLE_KEY?.trim() ?? "",
    clerkJwtTemplate: env.T3CODE_CLERK_JWT_TEMPLATE?.trim() ?? "",
  });
  return {
    name: "t3-strip-import-meta-env",
    options(options: BuildOptions) {
      return {
        ...options,
        transform: {
          ...options.transform,
          define: {
            ...options.transform?.define,
            __AXURION_CONNECT__: connect,
            ...(context.mode === "development" ? { "import.meta.env": "undefined" } : {}),
          },
        },
      };
    },
  };
}
