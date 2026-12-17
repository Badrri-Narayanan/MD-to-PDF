/** Starting points offered by the diagram editor. */
export const DIAGRAM_TEMPLATES = [
  { name: 'Flowchart', kind: 'mermaid', source: 'flowchart LR\n  A[Start] --> B{Decision}\n  B -- yes --> C[Do it]\n  B -- no --> D[Skip]\n  C --> E[End]\n  D --> E' },
  { name: 'Sequence', kind: 'mermaid', source: 'sequenceDiagram\n  participant U as User\n  participant A as App\n  U->>A: Request\n  A-->>U: Response' },
  { name: 'Class', kind: 'mermaid', source: 'classDiagram\n  class Document {\n    +String title\n    +export()\n  }\n  class Page\n  Document "1" --> "*" Page' },
  { name: 'State', kind: 'mermaid', source: 'stateDiagram-v2\n  [*] --> Draft\n  Draft --> Review\n  Review --> Published\n  Review --> Draft\n  Published --> [*]' },
  { name: 'Entity relationship', kind: 'mermaid', source: 'erDiagram\n  CUSTOMER ||--o{ ORDER : places\n  ORDER ||--|{ LINE_ITEM : contains' },
  { name: 'Gantt', kind: 'mermaid', source: 'gantt\n  title Plan\n  dateFormat YYYY-MM-DD\n  section Build\n  Design :a1, 2026-01-05, 5d\n  Build  :a2, after a1, 10d\n  section Ship\n  Release :after a2, 2d' },
  { name: 'Pie', kind: 'mermaid', source: 'pie title Time spent\n  "Writing" : 50\n  "Editing" : 30\n  "Formatting" : 20' },
  { name: 'Mind map', kind: 'mermaid', source: 'mindmap\n  root((Project))\n    Goals\n      Ship v1\n    Risks\n      Scope\n    People' },
  { name: 'Timeline', kind: 'mermaid', source: 'timeline\n  title Releases\n  2025 : Beta\n  2026 : 1.0 : 1.1' },
  { name: 'Bar chart (from a table)', kind: 'chart', source: 'type: bar\ntitle: Sales\ny: Units\n| Quarter | Sales | Target |\n|---|---|---|\n| Q1 | 120 | 100 |\n| Q2 | 150 | 140 |\n| Q3 | 170 | 160 |' },
  { name: 'Line chart (from a table)', kind: 'chart', source: 'type: line\ntitle: Visitors\n| Month | Site | App |\n|---|---|---|\n| Jan | 30 | 12 |\n| Feb | 42 | 20 |\n| Mar | 55 | 31 |' },
];
