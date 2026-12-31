import { createClerkClient, verifyToken } from "@clerk/backend";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Redacted from "effect/Redacted";
import * as Schema from "effect/Schema";

import * as RelayConfiguration from "../Config.ts";

export class IdentityProviderError extends Schema.TaggedError<IdentityProviderError>()(
  "IdentityProviderError",
  {
    operation: Schema.Literals([
      "verify_session_token",
      "verify_oauth_token",
      "get_user",
      "beta_access",
    ]),
    cause: Schema.Defect(),
  },
) {
  override get message(): string {
    return `Identity provider ${this.operation} failed`;
  }
}

export interface IdentityUserEmails {
  readonly primaryEmail: string | null;
  readonly verifiedEmails: ReadonlyArray<string>;
}

export class IdentityProvider extends Context.Service<
  IdentityProvider,
  {
    readonly verifySessionToken: (
      token: string,
    ) => Effect.Effect<{ readonly sub?: string; readonly aud?: unknown }, IdentityProviderError>;
    readonly verifyOAuthToken: (
      token: string,
    ) => Effect.Effect<{ readonly sub: string }, IdentityProviderError>;
    readonly getUserEmails: (
      userId: string,
    ) => Effect.Effect<IdentityUserEmails, IdentityProviderError>;
  }
>()("t3code-relay/auth/IdentityProvider") {}

export function restrictToBeta(
  provider: IdentityProvider["Service"],
  emails: Redacted.Redacted<string>,
) {
  const allowed = new Set(
    Redacted.value(emails)
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  );
  const checkAccess = Effect.fn("IdentityProvider.checkBetaAccess")(function* (claims: {
    readonly sub?: string;
  }) {
    if (claims.sub && allowed.size > 0) {
      const { primaryEmail, verifiedEmails } = yield* provider.getUserEmails(claims.sub);
      const primary = primaryEmail?.trim().toLowerCase();
      if (
        primary &&
        allowed.has(primary) &&
        verifiedEmails.some((email) => email.trim().toLowerCase() === primary)
      ) {
        return;
      }
    }
    return yield* new IdentityProviderError({ operation: "beta_access", cause: "access_denied" });
  });

  return IdentityProvider.of({
    verifySessionToken: Effect.fn("IdentityProvider.beta.verifySessionToken")((token: string) =>
      provider.verifySessionToken(token).pipe(Effect.tap(checkAccess)),
    ),
    verifyOAuthToken: Effect.fn("IdentityProvider.beta.verifyOAuthToken")((token: string) =>
      provider.verifyOAuthToken(token).pipe(Effect.tap(checkAccess)),
    ),
    getUserEmails: provider.getUserEmails,
  });
}

const makeClerk = Effect.gen(function* () {
  const config = yield* RelayConfiguration.RelayConfiguration;
  const makeClient = () =>
    createClerkClient({
      secretKey: Redacted.value(config.clerkSecretKey),
      publishableKey: config.clerkPublishableKey,
    });

  return IdentityProvider.of({
    verifySessionToken: Effect.fn("IdentityProvider.verifySessionToken")(function* (token) {
      return yield* Effect.tryPromise({
        try: () =>
          verifyToken(token, {
            secretKey: Redacted.value(config.clerkSecretKey),
            audience: config.clerkJwtAudience,
          }),
        catch: (cause) => new IdentityProviderError({ operation: "verify_session_token", cause }),
      });
    }),
    verifyOAuthToken: Effect.fn("IdentityProvider.verifyOAuthToken")(function* (token) {
      return yield* Effect.tryPromise({
        try: async () => {
          const state = await makeClient().authenticateRequest(
            new Request(config.relayIssuer, {
              headers: { authorization: `Bearer ${token}` },
            }),
            { acceptsToken: "oauth_token" },
          );
          const auth = state.toAuth();
          if (!state.isAuthenticated || !auth.userId) {
            throw new Error("OAuth token is not authenticated.");
          }
          return { sub: auth.userId };
        },
        catch: (cause) => new IdentityProviderError({ operation: "verify_oauth_token", cause }),
      });
    }),
    getUserEmails: Effect.fn("IdentityProvider.getUserEmails")(function* (userId) {
      return yield* Effect.tryPromise({
        try: async () => {
          const user = await makeClient().users.getUser(userId);
          return {
            primaryEmail: user.primaryEmailAddress?.emailAddress ?? null,
            verifiedEmails: user.emailAddresses
              .filter((address) => address.verification?.status === "verified")
              .map((address) => address.emailAddress),
          };
        },
        catch: (cause) => new IdentityProviderError({ operation: "get_user", cause }),
      });
    }),
  });
});

export const layerClerk = (emails: Redacted.Redacted<string>) =>
  Layer.effect(
    IdentityProvider,
    Effect.map(makeClerk, (provider) => restrictToBeta(provider, emails)),
  );
