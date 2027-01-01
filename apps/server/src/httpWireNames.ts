import { ORCHESTRATION_PROTOCOL_HEADER } from "@t3tools/contracts";
import * as Effect from "effect/Effect";
import * as Headers from "effect/http/Headers";
import * as HttpServerRequest from "effect/http/HttpServerRequest";

import * as McpInvocationContext from "./mcp/McpInvocationContext.ts";

const WELL_KNOWN_PREFIX = "/.well-known/axcode/";
const CANONICAL_WELL_KNOWN_PREFIX = "/.well-known/t3/";

const axcodeName = (header: string) => header.replace(/(?<=^|-)t3(?=-)/, "axcode");

const CANONICAL_HEADERS = [
  ORCHESTRATION_PROTOCOL_HEADER,
  McpInvocationContext.MODE_LIMIT_HEADER,
  McpInvocationContext.LINK_EXPIRES_AT_HEADER,
  McpInvocationContext.SENDER_THREAD_HEADER,
  McpInvocationContext.QUESTION_CURSOR_HEADER,
  McpInvocationContext.LINK_LABEL_HEADER,
].map((canonical) => [axcodeName(canonical), canonical] as const);

/**
 * Clients keep sending the original T3 names, which hosts that have not updated yet and T3 Code
 * hosts understand. Accepting the AXCode names too lets a later client switch to them.
 */
const withCanonicalNames = (request: HttpServerRequest.HttpServerRequest) => {
  const url = request.url.startsWith(WELL_KNOWN_PREFIX)
    ? CANONICAL_WELL_KNOWN_PREFIX + request.url.slice(WELL_KNOWN_PREFIX.length)
    : request.url;
  let headers = request.headers;
  for (const [axcode, canonical] of CANONICAL_HEADERS) {
    const value = headers[axcode];
    if (value !== undefined && headers[canonical] === undefined) {
      headers = Headers.set(headers, canonical, value);
    }
  }
  return url === request.url && headers === request.headers
    ? request
    : request.modify({ url, headers });
};

export const acceptAxcodeWireNames = <A, E, R>(
  effect: Effect.Effect<A, E, R | HttpServerRequest.HttpServerRequest>,
) => Effect.updateService(effect, HttpServerRequest.HttpServerRequest, withCanonicalNames);
