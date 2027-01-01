import { adoptLegacyEnv } from "@t3tools/shared/legacyEnv";

// Imported first by main.ts: other modules read the environment as they load.
adoptLegacyEnv(process.env);
