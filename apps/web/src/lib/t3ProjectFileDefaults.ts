import {
  LEGACY_T3_PROJECT_FILE_NAME,
  T3_PROJECT_FILE_NAME,
  type EnvironmentId,
  type ProjectReadFileResult,
  type T3ProjectFile,
} from "@t3tools/contracts";
import { parseT3ProjectFile } from "@t3tools/shared/t3ProjectFile";
import { executeAtomQuery } from "@t3tools/client-runtime/state/runtime";
import * as Option from "effect/Option";
import { AsyncResult } from "effect/reactivity";

import {
  getProjectFileQueryAtom,
  projectConfigFileNameAtom,
  resolveProjectFileQueryData,
} from "~/components/files/projectFilesQueryState";
import { appAtomRegistry } from "~/rpc/atomRegistry";

function toT3ProjectFile(
  environmentId: EnvironmentId,
  workspaceRoot: string,
  fileName: string,
  result: ProjectReadFileResult | null,
): T3ProjectFile | null {
  const data = resolveProjectFileQueryData(environmentId, workspaceRoot, fileName, result);
  if (data === null || data.exists === false || data.truncated) return null;
  return parseT3ProjectFile(data.contents);
}

// Matches the destination read bound used when a draft changes project or machine.
const REFRESH_WAIT_MS = 5_000;

export async function readT3ProjectFile(
  environmentId: EnvironmentId,
  workspaceRoot: string,
  signal?: AbortSignal,
): Promise<T3ProjectFile | null> {
  const read = (fileName: string) =>
    readProjectFileNamed(environmentId, workspaceRoot, fileName, signal);
  const current = await read(T3_PROJECT_FILE_NAME);
  const isMissing =
    resolveProjectFileQueryData(environmentId, workspaceRoot, T3_PROJECT_FILE_NAME, current)
      ?.exists === false;
  return isMissing
    ? toT3ProjectFile(
        environmentId,
        workspaceRoot,
        LEGACY_T3_PROJECT_FILE_NAME,
        await read(LEGACY_T3_PROJECT_FILE_NAME),
      )
    : toT3ProjectFile(environmentId, workspaceRoot, T3_PROJECT_FILE_NAME, current);
}

async function readProjectFileNamed(
  environmentId: EnvironmentId,
  workspaceRoot: string,
  fileName: string,
  signal?: AbortSignal,
): Promise<ProjectReadFileResult | null> {
  const query = getProjectFileQueryAtom(environmentId, workspaceRoot, fileName);
  // A refresh that fails, or stalls on a reconnecting host, keeps the last file read.
  const lastRead = Option.getOrNull(AsyncResult.value(appAtomRegistry.get(query)));
  const refreshWait = AbortSignal.timeout(REFRESH_WAIT_MS);
  const result = await executeAtomQuery(appAtomRegistry, query, {
    reportDefect: false,
    reportFailure: false,
    signal:
      lastRead === null ? signal : AbortSignal.any(signal ? [signal, refreshWait] : [refreshWait]),
  });
  return result._tag === "Success" ? result.value : lastRead;
}

/** The project's settled axcode.json, or `undefined` while none has loaded or a refresh is in flight. */
export function peekT3ProjectFile(
  environmentId: EnvironmentId,
  workspaceRoot: string,
): T3ProjectFile | null | undefined {
  const settled = (fileName: string) => {
    const result = appAtomRegistry.get(
      getProjectFileQueryAtom(environmentId, workspaceRoot, fileName),
    );
    return AsyncResult.isSuccess(result) && !result.waiting ? result.value : undefined;
  };
  const current = settled(T3_PROJECT_FILE_NAME);
  if (current === undefined) return undefined;
  const fileName = appAtomRegistry.get(projectConfigFileNameAtom(environmentId, workspaceRoot));
  const data = fileName === T3_PROJECT_FILE_NAME ? current : settled(fileName);
  return data === undefined
    ? undefined
    : toT3ProjectFile(environmentId, workspaceRoot, fileName, data);
}
