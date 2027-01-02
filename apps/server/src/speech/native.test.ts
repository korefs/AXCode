// oxlint-disable effecttsgo/node-builtin-import -- Worker fixtures write gzipped model files and inspect cleanup on real paths.
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";
import * as NodeZlib from "node:zlib";
import { expect, it } from "vite-plus/test";

import { loadNativeSpeechModel } from "./native.ts";

const fixture = (transcribe: string, maxAudioMs = 0, supportsVocabulary = false) =>
  `data:text/javascript,${encodeURIComponent(`export const TranscribeModel = { load: async () => ({ capabilities: { supportsStreaming: false, maxAudioMs: ${maxAudioMs}, languages: ["en-US", "de-DE"] }, supports: (feature) => feature === "vocabulary" && ${supportsVocabulary}, createSession: () => ({ dispose() {}, run: ${transcribe} }) }) };`)}`;

const streamingFixture = (feed: string, supportsVocabulary = false) =>
  `data:text/javascript,${encodeURIComponent(`
  export const TranscribeModel = { load: async () => ({
    capabilities: { supportsStreaming: true },
    supports: (feature) => feature === "vocabulary" && ${supportsVocabulary},
    createSession: () => ({
      dispose() {},
      stream: async (opts) => ({
        feed: ${feed},
        finalize: async () => {},
        text: { full: opts.vocabulary?.join(" / ") ?? opts.language ?? "hello world", committed: "hello ", tentative: "world" },
        reset() {},
      }),
    }),
  }) };
`)}`;

it("returns transcription from an isolated process and disposes it", async () => {
  const model = await loadNativeSpeechModel(
    "unused.gguf",
    new AbortController().signal,
    fixture("async (pcm) => ({ text: String(pcm[0]) })"),
  );
  try {
    expect(model.languages).toEqual(["en-US", "de-DE"]);
    expect(
      await model.transcribe(
        new Float32Array([0.25]),
        { timestamps: "none", language: "en" },
        false,
      ),
    ).toEqual({ text: "0.25" });
  } finally {
    await model.dispose();
  }
});

it("decodes on half the cores instead of the library's thread per core", async () => {
  const model = await loadNativeSpeechModel(
    "unused.gguf",
    new AbortController().signal,
    `data:text/javascript,${encodeURIComponent(`
      const createSession = ({ nThreads } = {}) => ({
        dispose() {},
        run: async () => ({ text: String(nThreads) }),
        stream: async () => ({
          feed: async () => ({ committedChanged: true }), finalize: async () => {}, reset() {},
          text: { full: String(nThreads), committed: "", tentative: "" },
        }),
      });
      export const TranscribeModel = { load: async () => ({
        capabilities: { supportsStreaming: true }, supports: () => false, createSession,
      }) };
    `)}`,
  );
  const cores = NodeOS.availableParallelism();
  const threads = String(Math.min(cores, Math.max(2, Math.floor(cores / 2))));
  try {
    expect(await model.transcribe(new Float32Array(512), { timestamps: "none" }, false)).toEqual({
      text: threads,
    });
    await model.begin({ timestamps: "none" }, false);
    await model.feed(new Float32Array(512));
    expect(await model.finish()).toBe(threads);
  } finally {
    await model.dispose();
  }
});

it("terminates hung native inference when the service shuts down", async () => {
  const controller = new AbortController();
  const model = await loadNativeSpeechModel(
    "unused.gguf",
    controller.signal,
    fixture("async () => { while (true) {} }"),
  );
  const pending = model.transcribe(
    new Float32Array([0.25]),
    {
      timestamps: "none",
      language: "en",
    },
    false,
  );
  const rejected = expect(pending).rejects.toThrow();
  controller.abort();
  await model.dispose();
  await rejected;
});

it("returns streaming previews and final text from an isolated process", async () => {
  const model = await loadNativeSpeechModel(
    "unused.gguf",
    new AbortController().signal,
    streamingFixture(
      "async () => ({ revision: 1, committedChanged: true, tentativeChanged: true })",
      true,
    ),
  );
  try {
    expect(model.supportsStreaming).toBe(true);
    await model.begin({ timestamps: "none" }, false);
    expect(await model.feed(new Float32Array(512).fill(0.25))).toEqual({
      revision: 1,
      text: { committed: "hello ", tentative: "world" },
    });
    expect(await model.finish()).toBe("hello world");
    await model.begin({ timestamps: "none", language: "fr" }, false);
    await model.reset();
    await model.begin({ timestamps: "none", language: "fr" }, false);
    await model.feed(new Float32Array(512));
    expect(await model.finish()).toBe("fr");
    await model.begin(
      { timestamps: "none", language: "fr", vocabulary: ["AXCode", "GitHub"] },
      false,
    );
    await model.feed(new Float32Array(512).fill(0.25));
    expect(await model.finish()).toBe("AXCode / GitHub");
  } finally {
    await model.dispose();
  }
});

const vadFixture = ({
  streaming = false,
  failVad = false,
  failVadLoad = false,
  failAsr = false,
  maxAudioMs = 4000,
} = {}) =>
  `data:text/javascript,${encodeURIComponent(`
    const summarize = pcm => String(pcm.length) + ":" + pcm[0].toFixed(2) + ":" + pcm[pcm.length - 1].toFixed(2);
    export const TranscribeModel = { load: async (path, options) => {
      if (path === "vad.gguf") {
        if (${failVadLoad}) throw new Error("VAD unavailable");
        if (options.backend !== "cpu") throw new Error("VAD must use CPU");
        return { vadInfo: { sampleRate: 16000, frameSamples: 512 }, dispose() {},
          createVadSession: ({ nThreads }) => {
            if (nThreads !== 1) throw new Error("VAD thread count");
            let pending = []; let at = 0;
            const score = final => {
              const firstFrame = at;
              const probs = [];
              while (pending.length >= 512 || final && pending.length) {
                probs.push(pending[0] > 0.5 ? 0.9 : 0);
                pending.splice(0, 512); at++;
              }
              return { firstFrame, probs };
            };
            return { dispose() {}, streamReset: async () => { pending = []; at = 0; },
              streamFeed: async pcm => {
                if (${failVad} && pcm[0] < 0) throw new Error("VAD fixture failed");
                pending.push(...pcm); return score(false);
              },
              streamFlush: async () => score(true),
            };
          },
        };
      }
      return { backend: "CPU", supports: () => false,
        capabilities: { supportsStreaming: ${streaming}, maxAudioMs: ${maxAudioMs} },
        createSession: () => {
          let all = [];
          return { dispose() {},
            run: async pcm => { if (${failAsr}) throw new Error("ASR fixture failed"); return { text: summarize(pcm) }; },
            stream: async () => ({
            feed: async pcm => { all.push(...pcm); return { committedChanged: true }; },
            finalize: async () => {}, reset() { all = []; },
            get text() { const full = summarize(all); return { committed: full, tentative: "", full }; },
          }) };
        },
      };
    }};
  `)}`;

it("filters silence and preserves partial speech through the production worker and resets between recordings", async () => {
  for (const streaming of [false, true]) {
    const model = await loadNativeSpeechModel(
      "asr.gguf",
      new AbortController().signal,
      vadFixture({ streaming }),
      "cpu",
    );
    try {
      expect(
        await model.transcribe(new Float32Array(2000), { timestamps: "none" }, true, "vad.gguf"),
      ).toEqual({ text: "" });
      expect(
        await model.transcribe(
          new Float32Array([0.8, 0.6]),
          { timestamps: "none" },
          true,
          "vad.gguf",
        ),
      ).toEqual({ text: "2:0.80:0.60" });
      expect(
        await model.transcribe(new Float32Array(2000), { timestamps: "none" }, false, "vad.gguf"),
      ).toEqual({ text: "2000:0.00:0.00" });
      for (const cancel of [true, false]) {
        await model.begin({ timestamps: "none" }, true, "vad.gguf");
        await model.feed(new Float32Array(600));
        expect(await model.finish()).toBe("");
        await model.begin({ timestamps: "none" }, true, "vad.gguf");
        await model.feed(new Float32Array(511).fill(0.8));
        if (cancel) await model.reset();
        else expect(await model.finish()).toBe("511:0.80:0.80");
      }
    } finally {
      await model.dispose();
    }
  }
});

it("decodes complete stable chunks before Stop and returns the ordered final tail", async () => {
  const model = await loadNativeSpeechModel(
    "asr.gguf",
    new AbortController().signal,
    vadFixture(),
    "cpu",
  );
  try {
    await model.begin({ timestamps: "none" }, false, "vad.gguf");
    await model.feed(new Float32Array(16000).fill(0.1));
    await model.feed(new Float32Array(16000).fill(0.2));
    const update = await model.feed(new Float32Array(16000).fill(0.3));
    expect(update.text).toEqual({ committed: "32000:0.10:0.20", tentative: "" });
    await model.feed(new Float32Array([0.4, 0.5]));
    expect(await model.finish()).toBe("32000:0.10:0.20 16002:0.30:0.50");
  } finally {
    await model.dispose();
  }
});

const tinyAsrFixture = `
  import { existsSync, readFileSync } from "node:fs";
  import { dirname } from "node:path";
  let files;
  export async function loadModel(source, options) {
    files = source;
    if (readFileSync(source.model, "utf8") !== "MODEL" || readFileSync(source.vad, "utf8") !== "VAD")
      throw new Error("TinyASR files were not decompressed");
    if (options.offline !== true) throw new Error("TinyASR load may use the network");
    const checkCleanup = () => {
      if (existsSync(files.model) || existsSync(files.vad) || existsSync(dirname(files.model)))
        throw new Error("TinyASR temporary files were not cleaned up");
    };
    return {
      languages: ["en", "es"],
      async transcribe(pcm, opts) {
        checkCleanup();
        return { text: (opts.language ?? "none") + ":" + pcm.length + ":" + options.threads };
      },
      stream(opts) {
        checkCleanup();
        const handlers = {};
        let total = 0;
        const stream = {
          on(event, listener) {
            handlers[event] = listener;
            return stream;
          },
          async push(samples) {
            total += samples.length;
            handlers.partial({ text: "d" + total });
            handlers.commit({
              words: [{ text: opts.language + ":w" + total, join: false }],
            });
          },
          async finish() {
            return { text: "f:" + opts.language + ":" + total };
          },
          close() {},
        };
        return stream;
      },
      close() {},
    };
  }
`;

it("loads TinyASR from decompressed private copies and supports language fallback and live previews", async () => {
  const directory = NodeFS.mkdtempSync(NodePath.join(NodeOS.tmpdir(), "tinyasr-test-"));
  try {
    const modelPath = NodePath.join(directory, "model.tzf.gz");
    const vadPath = NodePath.join(directory, "silero_vad.onnx.gz");
    NodeFS.writeFileSync(modelPath, NodeZlib.gzipSync("MODEL"));
    NodeFS.writeFileSync(vadPath, NodeZlib.gzipSync("VAD"));
    const moduleUrl = `data:text/javascript,${encodeURIComponent(tinyAsrFixture)}`;
    const cores = NodeOS.availableParallelism();
    const threads = Math.min(cores, Math.max(2, Math.floor(cores / 2)));
    const model = await loadNativeSpeechModel(
      modelPath,
      new AbortController().signal,
      moduleUrl,
      "cpu",
      vadPath,
      "en",
    );
    try {
      expect(model.backend).toBe("CPU");
      expect(model.languages).toEqual(["en", "es"]);
      expect(
        await model.transcribe(new Float32Array([0.5]), { timestamps: "none" }, false, vadPath),
      ).toEqual({ text: `en:1:${threads}` });
      expect(
        await model.transcribe(
          new Float32Array([0.25, 0.5]),
          { timestamps: "none", language: "es" },
          false,
        ),
      ).toEqual({ text: `es:2:${threads}` });
      await model.begin({ timestamps: "none" }, false);
      expect(await model.feed(new Float32Array(10))).toEqual({
        revision: 1,
        text: { committed: "en:w10", tentative: "d10" },
      });
      expect(await model.finish()).toBe("f:en:10");
      await model.begin({ timestamps: "none", language: "es" }, false);
      expect(await model.feed(new Float32Array(5))).toEqual({
        revision: 1,
        text: { committed: "es:w5", tentative: "d5" },
      });
      await model.reset();
      await model.begin({ timestamps: "none" }, false);
      expect(await model.feed(new Float32Array(2))).toEqual({
        revision: 1,
        text: { committed: "en:w2", tentative: "d2" },
      });
      expect(await model.finish()).toBe("f:en:2");
    } finally {
      await model.dispose();
    }
  } finally {
    NodeFS.rmSync(directory, { recursive: true, force: true });
  }
});

it("uses bounded offline chunks for a native streaming model without opening a stream", async () => {
  const moduleUrl = `data:text/javascript,${encodeURIComponent(`
    export const TranscribeModel = { load: async () => ({
      capabilities: { supportsStreaming: true, maxAudioMs: 4000 },
      supports: () => false,
      createSession: () => ({
        dispose() {},
        stream: () => { throw new Error("Offline inference must not open a stream"); },
        run: async pcm => {
          if (pcm.length > 32000) throw new Error("Model input limit exceeded");
          return { text: String(pcm.length) };
        },
      }),
    }) };
  `)}`;
  const model = await loadNativeSpeechModel("asr.gguf", new AbortController().signal, moduleUrl);
  try {
    expect(
      await model.transcribe(new Float32Array(48002).fill(0.8), { timestamps: "none" }, false),
    ).toEqual({ text: "32000 16002" });
  } finally {
    await model.dispose();
  }
});
