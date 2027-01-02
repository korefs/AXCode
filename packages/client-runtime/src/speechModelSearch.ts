import { effectiveSpeechLanguage } from "@t3tools/shared/speech";
import type {
  EnvironmentSpeechModel,
  EnvironmentSpeechModels,
  EnvironmentSpeechStatus,
} from "@t3tools/contracts";
import { foldSearchText } from "@t3tools/shared/path";

const languageNames = new Map<string, Intl.DisplayNames>();

export function speechLanguageLabel(code: string, locale: string): string {
  // Hermes builds without Intl.DisplayNames fall back to the code.
  if (typeof Intl.DisplayNames !== "function") return code.toUpperCase();
  let names = languageNames.get(locale);
  if (!names) {
    names = new Intl.DisplayNames([locale], { type: "language" });
    languageNames.set(locale, names);
  }
  return names.of(code) ?? code.toUpperCase();
}

export function speechModelMatchesSearch(
  model: Pick<EnvironmentSpeechModel, "name" | "description" | "languages">,
  search: string,
  locale: string,
): boolean {
  const query = foldSearchText(search.trim());
  if (!query) return true;
  return foldSearchText(
    [
      model.name,
      model.description,
      ...model.languages.flatMap((code) => [code, speechLanguageLabel(code, locale)]),
    ].join(" "),
  ).includes(query);
}

export function deviceSpeechLanguage(preferences?: {
  readonly speechPackLanguage?: string;
  readonly language?: string;
}) {
  const saved = preferences?.speechPackLanguage;
  if (saved && saved !== "auto") return saved;
  const locale = preferences?.language;
  return (
    locale && locale !== "system" ? locale : new Intl.DateTimeFormat().resolvedOptions().locale
  )
    .split(/[-_]/)[0]!
    .toLowerCase();
}

export function preferredPackLanguage(languages: readonly string[], preferred: readonly string[]) {
  return preferred
    .map((tag) => tag.toLowerCase().split(/[-_]/)[0]!)
    .find((code) => languages.includes(code));
}

/** A TinyASR pack can contain several languages but cannot detect which one is spoken. */
export function speechPackLanguage(
  modelId: string,
  languages: readonly string[] | undefined,
  preferred: readonly string[],
) {
  return modelId.startsWith("tinyasr/") && languages
    ? preferredPackLanguage(languages, preferred)
    : undefined;
}

export function matchesSpeechModelLanguages(
  model: EnvironmentSpeechModel,
  filters: readonly string[],
  fallback: string,
) {
  if (!model.id.startsWith("tinyasr/")) {
    return filters.every((language) => model.languages.includes(language));
  }
  return (
    model.active ||
    model.state !== "downloadable" ||
    !!preferredPackLanguage(model.languages, filters.length ? filters : [fallback])
  );
}

/** Mobile's search field doubles as its language filter. A model-name search alone
 * should not expand the entire family of downloadable packs. */
export function searchSpeechModels(
  models: readonly EnvironmentSpeechModel[],
  search: string,
  locale: string,
  preference: string,
) {
  const query = foldSearchText(search.trim());
  const codes = [...new Set(models.flatMap((model) => model.languages))];
  const exact = query && preferredPackLanguage(codes, [query]);
  const filters = !query
    ? []
    : exact
      ? [exact]
      : codes.filter((code) => foldSearchText(speechLanguageLabel(code, locale)).startsWith(query));
  const language = filters.length === 1 ? filters[0]! : preference;
  return {
    language,
    models: models.filter(
      (model) =>
        matchesSpeechModelLanguages(
          model,
          model.id.startsWith("tinyasr/") ? filters : [],
          preference,
        ) &&
        (exact ? model.languages.includes(exact) : speechModelMatchesSearch(model, search, locale)),
    ),
  };
}

export function selectedPackLanguage(
  result: EnvironmentSpeechModels,
  id: string,
  language: string,
) {
  const active = result.models.find(
    (model) => model.id === id && model.active && model.state === "installed",
  );
  return speechPackLanguage(id, active?.languages, [language]);
}

export function mobileRecognitionLanguage(
  status: Extract<EnvironmentSpeechStatus, { supported: true }>,
  intent: string,
) {
  if (!status.languages) return "auto";
  return effectiveSpeechLanguage(
    {
      languages: status.languages,
      supportsLanguageDetection: status.supportsLanguageDetection ?? false,
    },
    speechPackLanguage(status.modelId, status.languages, [intent, deviceSpeechLanguage()]) ??
      "auto",
  );
}
