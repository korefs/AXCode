import { normalizeSecureRelayUrl } from "@t3tools/shared/relayUrl";

declare const __AXURION_CONNECT__:
  | {
      readonly relayUrl: string;
      readonly clerkPublishableKey: string;
      readonly clerkJwtTemplate: string;
    }
  | undefined;

const config = typeof __AXURION_CONNECT__ === "undefined" ? undefined : __AXURION_CONNECT__;
export const CLERK_PUBLISHABLE_KEY = config?.clerkPublishableKey ?? "";
export const CLERK_RELAY_JWT_TEMPLATE = config?.clerkJwtTemplate ?? "";
export const RELAY_URL =
  CLERK_PUBLISHABLE_KEY && CLERK_RELAY_JWT_TEMPLATE
    ? (normalizeSecureRelayUrl(config?.relayUrl ?? "") ?? "")
    : "";
export const connectConfigured = RELAY_URL !== "";
