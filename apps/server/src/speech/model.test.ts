import { expect, it } from "vite-plus/test";

import catalog from "./catalog.json" with { type: "json" };
import { DEFAULT_SPEECH_MODEL_ID, getSpeechModel, SPEECH_MODELS, TINY_ASR_VAD } from "./model.ts";
import tinyAsrCatalog from "./tinyAsrCatalog.json" with { type: "json" };

const TINY_ASR_FILES = `https://huggingface.co/${tinyAsrCatalog.repository}/resolve/${tinyAsrCatalog.revision}/models/`;
const tinyAsrId = (file: string) => `tinyasr/${file.replace(/\.tzf\.gz$/, "")}`;

it("offers the full eligible catalog through one canonical registry", () => {
  const ids = new Set(SPEECH_MODELS.map((model) => model.id));
  expect(ids).toEqual(
    new Set([
      ...catalog.models.map((model) => model.id),
      ...tinyAsrCatalog.packs.map((pack) => tinyAsrId(pack.file)),
    ]),
  );
  expect(ids.size).toBe(SPEECH_MODELS.length);
  expect(new Set(SPEECH_MODELS.map((model) => model.filename)).size).toBe(SPEECH_MODELS.length);
  expect(getSpeechModel(DEFAULT_SPEECH_MODEL_ID)).toBeDefined();
  for (const id of ["parakeet-ultra", "orukeet", "granite-speech-5.0-470m-turboctc"]) {
    expect(getSpeechModel(`handy-computer/${id}-gguf`)).toBeDefined();
  }
  for (const id of [
    "canary-1b",
    "granite-speech-5.0-470m-turboctc-nc",
    "lang-id-voxlingua107-ecapa",
    "silero-vad-v6.2",
    "diar_streaming_sortformer_4spk-v2.1",
  ]) {
    expect(getSpeechModel(`handy-computer/${id}-gguf`)).toBeUndefined();
  }
});

it("pins each TinyASR pack to its own verified file", () => {
  expect(tinyAsrCatalog.revision).toMatch(/^[a-f\d]{40}$/);
  const languages = new Set<string>();
  for (const pack of tinyAsrCatalog.packs) {
    expect(pack.file).toMatch(/^[^/\\]+\.tzf\.gz$/);
    expect(pack.size).toBeGreaterThan(0);
    expect(pack.sha256).toMatch(/^[a-f\d]{64}$/);
    expect(pack.languages.length).toBeGreaterThan(0);
    expect(pack.languages).toEqual([...new Set(pack.languages)]);
    for (const language of pack.languages) {
      expect(language).toBe(language.toLowerCase().split(/[-_]/)[0]);
      expect(languages.has(language)).toBe(false);
      languages.add(language);
    }
    const definition = getSpeechModel(tinyAsrId(pack.file));
    expect(definition).toMatchObject({
      revision: tinyAsrCatalog.revision,
      name: `TinyASR · ${pack.languages.map((language) => language.toUpperCase()).join("/")}`,
      description: "",
      filename: pack.file,
      url: `${TINY_ASR_FILES}${pack.file}`,
      size: pack.size,
      sha256: pack.sha256,
      languages: pack.languages,
      recommended: false,
      supportsStreaming: true,
      supportsLanguageDetection: false,
      supportsTranslation: false,
    });
    expect(definition?.benchmark).toBeUndefined();
  }
  expect(getSpeechModel("tinyasr/en-ru-uk")?.languages).toEqual(["en", "ru", "uk"]);
  expect(getSpeechModel("tinyasr/en-es-it-pt")?.languages).toEqual(["pt", "es", "it"]);
  expect(getSpeechModel("tinyasr/en-fa")).toBeUndefined();
  expect(getSpeechModel("tinyasr/fa")?.languages).toEqual(["fa"]);
  expect(getSpeechModel("tinyasr/gu-bn-pa-si-or-as")?.languages).toEqual([
    "gu",
    "pa",
    "si",
    "or",
    "as",
  ]);
});

it("pins the TinyASR VAD beside the packs", () => {
  expect(TINY_ASR_VAD).toEqual({
    id: "tinyasr/silero-vad",
    revision: tinyAsrCatalog.revision,
    filename: tinyAsrCatalog.vad.file,
    url: `${TINY_ASR_FILES}${tinyAsrCatalog.vad.file}`,
    size: tinyAsrCatalog.vad.size,
    sha256: tinyAsrCatalog.vad.sha256,
  });
});
