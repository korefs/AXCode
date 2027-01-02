const TINYASR_MODEL_MAX_BYTES = 128 * 1024 * 1024;
const TINYASR_VAD_MAX_BYTES = 16 * 1024 * 1024;
let tinyAsrModel;
let tinyAsrDefaultLanguage;
let tinyAsrStream;
let tinyAsrCommitted = "";
let tinyAsrDraft = "";
let tinyAsrRevision = 0;

const loadTinyAsrModule = async (moduleUrl) => {
  if (moduleUrl) return await import(moduleUrl);
  const { createRequire, findPackageJSON } = await import("node:module");
  const { pathToFileURL } = await import("node:url");
  const packagePath = findPackageJSON("tinyasr-node", baseUrl);
  if (!packagePath) throw new Error("The TinyASR speech package is unavailable.");
  return await import(pathToFileURL(createRequire(packagePath).resolve("tinyasr-node")).href);
};

const gunzipTinyAsrFile = async (source, destination, maxBytes) => {
  const { createReadStream, createWriteStream } = await import("node:fs");
  const { Transform } = await import("node:stream");
  const { pipeline } = await import("node:stream/promises");
  const { createGunzip } = await import("node:zlib");
  let bytes = 0;
  const bound = new Transform({
    transform(chunk, _encoding, callback) {
      bytes += chunk.byteLength;
      if (bytes > maxBytes)
        return callback(new Error("TinyASR file is larger than the allowed size."));
      callback(null, chunk);
    },
  });
  await pipeline(
    createReadStream(source),
    createGunzip(),
    bound,
    createWriteStream(destination, { mode: 0o600, flags: "wx" }),
  );
};

const loadTinyAsr = async (message) => {
  const { mkdtemp, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const tinyAsrModule = await loadTinyAsrModule(message.moduleUrl);
  const directory = await mkdtemp(join(tmpdir(), "axcode-tinyasr-"));
  const files = {
    model: join(directory, "model.tzf"),
    vad: join(directory, "silero_vad.onnx"),
  };
  let loaded;
  try {
    await gunzipTinyAsrFile(message.path, files.model, TINYASR_MODEL_MAX_BYTES);
    await gunzipTinyAsrFile(message.vadPath, files.vad, TINYASR_VAD_MAX_BYTES);
    loaded = await tinyAsrModule.loadModel(files, { threads: message.nThreads, offline: true });
  } finally {
    await rm(directory, { recursive: true, force: true }).catch(() => undefined);
  }
  tinyAsrModel = loaded;
  tinyAsrDefaultLanguage =
    message.tinyAsrLanguage && message.tinyAsrLanguage !== "auto"
      ? message.tinyAsrLanguage
      : undefined;
  process.send({
    type: "t3-speech-reply",
    ok: true,
    backend: "CPU",
    languages: loaded.languages,
    supportsStreaming: true,
    supportsLongForm: true,
    supportsTranslation: false,
    supportsVocabulary: false,
  });
};

const appendTinyAsrWords = (text, words) => {
  for (const word of words) text += (text && !word.join ? " " : "") + word.text;
  return text;
};

const closeTinyAsrStream = () => {
  if (tinyAsrStream) {
    try {
      tinyAsrStream.close();
    } catch {
      // The SDK closes the stream itself at finish.
    }
  }
  tinyAsrStream = undefined;
  tinyAsrCommitted = "";
  tinyAsrDraft = "";
};

const tinyAsrSettings = (options) => {
  const language =
    options.language && options.language !== "auto" ? options.language : tinyAsrDefaultLanguage;
  return { sampleRate: 16_000, ...(language ? { language } : {}) };
};

const tinyAsrBegin = (options) => {
  closeTinyAsrStream();
  tinyAsrRevision = 0;
  const stream = tinyAsrModel.stream(tinyAsrSettings(options));
  stream.on("partial", (draft) => {
    tinyAsrDraft = draft.text;
  });
  stream.on("commit", (segment) => {
    tinyAsrCommitted = appendTinyAsrWords(tinyAsrCommitted, segment.words);
  });
  stream.on("replace", (segment) => {
    tinyAsrCommitted = appendTinyAsrWords("", segment.words);
  });
  tinyAsrStream = stream;
};

const tinyAsrFeed = async (pcm) => {
  if (!tinyAsrStream) throw new Error("TinyASR stream is not ready.");
  await tinyAsrStream.push(pcm);
  return { committed: tinyAsrCommitted, tentative: tinyAsrDraft };
};

const tinyAsrFinish = async () => {
  const stream = tinyAsrStream;
  try {
    if (!stream) return "";
    return (await stream.finish()).text;
  } finally {
    closeTinyAsrStream();
  }
};

const tinyAsrTranscribe = async (message) => {
  closeTinyAsrStream();
  return (await tinyAsrModel.transcribe(message.pcm, tinyAsrSettings(message.options))).text;
};

// oxlint-disable-next-line no-unused-vars -- The dictation script calls this in the same worker process.
const handleTinyAsrMessage = async (message) => {
  if (message.engine !== "tinyasr") return false;
  if (message.kind === "load") {
    await loadTinyAsr(message);
    return true;
  }
  if (message.kind === "begin") {
    tinyAsrBegin(message.options);
    process.send({ type: "t3-speech-reply", ok: true });
    return true;
  }
  if (message.kind === "feed") {
    const preview = await tinyAsrFeed(message.pcm);
    process.send({
      type: "t3-speech-reply",
      ok: true,
      revision: ++tinyAsrRevision,
      preview,
    });
    return true;
  }
  if (message.kind === "finish") {
    const text = await tinyAsrFinish();
    process.send({ type: "t3-speech-reply", ok: true, text });
    return true;
  }
  if (message.kind === "reset") {
    closeTinyAsrStream();
    process.send({ type: "t3-speech-reply", ok: true });
    return true;
  }
  if (message.kind === "transcribe") {
    const text = await tinyAsrTranscribe(message);
    process.send({ type: "t3-speech-reply", ok: true, text });
    return true;
  }
  throw new Error("Unknown TinyASR speech request.");
};
