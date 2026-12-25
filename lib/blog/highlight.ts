import { bundledLanguages, bundledLanguagesAlias, codeToHtml } from 'shiki';

const LANGUAGE_LABELS: Record<string, string> = {
  ts: 'TypeScript', typescript: 'TypeScript', tsx: 'TSX', js: 'JavaScript', javascript: 'JavaScript',
  jsx: 'JSX', json: 'JSON', jsonc: 'JSON', bash: 'Bash', sh: 'Shell', shell: 'Shell', zsh: 'Shell',
  powershell: 'PowerShell', ps1: 'PowerShell', py: 'Python', python: 'Python', sql: 'SQL',
  html: 'HTML', css: 'CSS', yaml: 'YAML', yml: 'YAML', md: 'Markdown', markdown: 'Markdown',
  prisma: 'Prisma', go: 'Go', rust: 'Rust', rs: 'Rust', diff: 'Diff', toml: 'TOML', text: 'Text',
};

export function normalizeLanguage(lang: string | undefined): string {
  const value = (lang || '').trim().split(/\s+/)[0].toLowerCase();
  if (value && (value in bundledLanguages || value in bundledLanguagesAlias)) return value;
  return 'text';
}

export function languageLabel(lang: string): string {
  return LANGUAGE_LABELS[lang] ?? lang.toUpperCase();
}

/**
 * Server-side syntax highlighting. Emits light colors inline and the dark
 * palette as --shiki-dark variables, switched in globals.css. Shiki escapes
 * the code, so the returned HTML is safe to inject.
 */
export async function highlightCode(code: string, lang: string): Promise<string> {
  return codeToHtml(code, {
    lang,
    themes: { light: 'github-light', dark: 'github-dark' },
    defaultColor: 'light',
  });
}
