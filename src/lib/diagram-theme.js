const SANS = 'Helvetica, Arial, "Liberation Sans", sans-serif';
const SERIF = 'Georgia, "Times New Roman", serif';

const THEMES = {
  classic: {
    theme: 'base',
    fontFamily: SANS,
    palette: ['#7c5cff', '#06b6d4', '#f59e0b', '#10b981', '#ef4444', '#64748b'],
    vars: { primaryColor: '#ede9fe', primaryBorderColor: '#7c5cff', primaryTextColor: '#1f2328', lineColor: '#6d28d9', secondaryColor: '#e0f7fb', tertiaryColor: '#f8f9fb' },
  },
  github: {
    theme: 'neutral',
    fontFamily: SANS,
    palette: ['#0969da', '#1a7f37', '#bf8700', '#cf222e', '#8250df', '#57606a'],
    vars: {},
  },
  academic: {
    theme: 'neutral',
    fontFamily: SERIF,
    palette: ['#1a3d7c', '#8c2d19', '#4d6b2f', '#7a5c1e', '#5b3b77', '#555555'],
    vars: {},
  },
  minimal: {
    theme: 'base',
    fontFamily: SANS,
    palette: ['#27272a', '#71717a', '#a1a1aa', '#52525b', '#d4d4d8', '#3f3f46'],
    vars: { primaryColor: '#fafafa', primaryBorderColor: '#a1a1aa', primaryTextColor: '#18181b', lineColor: '#52525b', secondaryColor: '#f4f4f5', tertiaryColor: '#ffffff' },
  },
};

/**
 * Mermaid settings for a document style. Diagrams use system fonts even in the preview:
 * a diagram exported as an image can't load web fonts, so this keeps preview and PDF alike.
 * The paper is always white, so the app's dark theme never applies here.
 */
export function diagramTheme(docStyle) {
  const t = THEMES[docStyle] ?? THEMES.classic;
  return {
    key: docStyle in THEMES ? docStyle : 'classic',
    palette: t.palette,
    config: {
      theme: t.theme,
      fontFamily: t.fontFamily,
      themeVariables: { ...t.vars, fontFamily: t.fontFamily, xyChart: { plotColorPalette: t.palette.join(', ') } },
    },
  };
}
