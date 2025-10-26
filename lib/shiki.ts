import {
  createHighlighter,
  type IShikiTheme,
  type ILanguage,
} from 'shiki';

export async function highlightCode(
  code: string,
  lang: ILanguage,
  theme: IShikiTheme
) {
  const highlighter = await createHighlighter({
    themes: [theme],
    langs: [lang],
  });
  const html = highlighter.codeToHtml(code, {
    lang,
    theme,
    bg: 'transparent',
  });
  return html;
}