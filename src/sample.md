# Markdown to PDF

Write Markdown on the left and the preview on the right updates as you type.
When it looks right, hit **Download PDF**, or **Print** for a PDF with selectable text.

[[toc]]

## What you can do

- **Open** `.md` files, or drag them onto the page; each becomes a new document under **Documents**
- **Listen**: press play below, or double-click any word to start reading from there
- **Share** a document as a link, or save it back as `.md`
- Paste a screenshot, a spreadsheet range or a formatted web page, and it becomes Markdown

> [!TIP]
> Front matter sets the look of one document, and can add a cover, headers and footers,
> or turn it into slides. Start a document with `---`, then lines like `style: academic`,
> `footer: "{page} / {pages}"` or `mode: slides`, then `---`.

## Diagrams and charts

```mermaid
flowchart LR
  A[Write] --> B{Looks right?}
  B -- yes --> C[Export]
  B -- no --> A
```

Hover a diagram and press **Edit** for a bigger editor with templates. Charts come from tables:

```chart
type: bar
title: Words written
| Day | Words |
|-----|------:|
| Mon | 320   |
| Tue | 540   |
| Wed | 410   |
```

## Math, code and tables

The area of a circle is $A = \pi r^2$, and[^1]

$$
\sum_{n=1}^{\infty} \frac{1}{n^2} = \frac{\pi^2}{6}
$$

```js
function greet(name) {
  return `Hello, ${name}!`;
}
```

| Feature       | Supported |
|---------------|:---------:|
| Tables        | ✅ |
| Read aloud    | ✅ |
| ~~Magic~~     | ❌ |

Force a new page with `<div class="page-break"></div>`.

[^1]: Footnotes are numbered for you and listed at the end.
