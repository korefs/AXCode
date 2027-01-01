import type { MarkdownInstance } from "astro";

export const legalDocuments = ["privacy-policy", "terms-of-service", "security-policy"] as const;

const pages = import.meta.glob<
  MarkdownInstance<{ title: string; description: string; updated: string }>
>("./legal/*.md", { eager: true });

export function legalPage(document: string, language: string) {
  const page = pages[`./legal/${document}.${language}.md`];
  if (!page) throw new Error(`Missing ${language} translation of ${document}.`);
  return page;
}

export const sitePath = (language: string, page = "") =>
  import.meta.env.BASE_URL +
  [language, page]
    .filter(Boolean)
    .map((part) => part + "/")
    .join("");
