import type { EnvironmentSpeechModel } from "@t3tools/contracts";
import catalog from "./catalog.json" with { type: "json" };
import type { ModelFile } from "./SpeechModelStore.ts";
import tinyAsrCatalog from "./tinyAsrCatalog.json" with { type: "json" };

export type SpeechModel = {
  readonly id: string;
  readonly revision: string;
  readonly name: string;
  readonly description: string;
  readonly filename: string;
  /** A direct file URL when the file is not at `<id>/resolve/<revision>/<filename>`. */
  readonly url?: string;
  readonly size: number;
  readonly sha256: string;
  readonly languages: readonly string[];
  readonly accuracy: number;
  readonly speed: number;
  /** Absent for models without reference measurements, such as TinyASR. */
  readonly benchmark?: NonNullable<EnvironmentSpeechModel["benchmark"]>;
  readonly recommended: boolean;
  readonly supportsStreaming: boolean;
  readonly supportsLanguageDetection: boolean;
  readonly supportsTranslation: boolean;
  /** Files earlier catalogs installed under this id; they stay usable after a catalog update. */
  readonly superseded?: ReadonlyArray<Pick<SpeechModel, "size" | "sha256">>;
};

const SUPERSEDED_FILES: Readonly<Partial<Record<string, NonNullable<SpeechModel["superseded"]>>>> =
  {
    // Revision 5eaf945c, which catalogs installed before moving to a newer upstream revision.
    "handy-computer/whisper-large-v3-turbo-gguf": [
      {
        size: 886381760,
        sha256: "b2e30cc286bc9f3aba4db9099fc7403543497c05ce7100d0d83091ddfd25a183",
      },
    ],
  };

const tinyAsrFileUrl = (file: string) =>
  `https://huggingface.co/${tinyAsrCatalog.repository}/resolve/${tinyAsrCatalog.revision}/models/${file}`;
const tinyAsrModelId = (file: string) => `tinyasr/${file.replace(/\.tzf\.gz$/, "")}`;
const tinyAsrModelName = (languages: readonly string[]) =>
  `TinyASR · ${languages.map((language) => language.toUpperCase()).join("/")}`;

// Scores remain required by the wire schema but are not displayed.
export const SPEECH_MODELS: readonly SpeechModel[] = [
  ...catalog.models.map((model) => {
    const superseded = SUPERSEDED_FILES[model.id];
    return { ...model, accuracy: 0, speed: 0, ...(superseded ? { superseded } : {}) };
  }),
  // TinyASR packs have no reference benchmark, so they stay out of recommendation ranking.
  ...tinyAsrCatalog.packs.map((pack) => ({
    id: tinyAsrModelId(pack.file),
    revision: tinyAsrCatalog.revision,
    name: tinyAsrModelName(pack.languages),
    description: "",
    filename: pack.file,
    url: tinyAsrFileUrl(pack.file),
    size: pack.size,
    sha256: pack.sha256,
    languages: pack.languages,
    accuracy: 0,
    speed: 0,
    recommended: false,
    supportsStreaming: true,
    supportsLanguageDetection: false,
    supportsTranslation: false,
  })),
];

/** TinyASR's pack alone cannot transcribe; it also needs this pinned Silero build. */
export const TINY_ASR_VAD: ModelFile = {
  id: "tinyasr/silero-vad",
  revision: tinyAsrCatalog.revision,
  filename: tinyAsrCatalog.vad.file,
  url: tinyAsrFileUrl(tinyAsrCatalog.vad.file),
  size: tinyAsrCatalog.vad.size,
  sha256: tinyAsrCatalog.vad.sha256,
};

export const DEFAULT_SPEECH_MODEL_ID = "handy-computer/parakeet-unified-en-0.6b-gguf";
export const getSpeechModel = (modelId: string): SpeechModel | undefined =>
  SPEECH_MODELS.find((model) => model.id === modelId);

export { effectiveSpeechLanguage } from "@t3tools/shared/speech";
