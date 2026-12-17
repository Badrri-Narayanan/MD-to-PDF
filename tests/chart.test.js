import { describe, expect, it } from 'vitest';
import { chartToMermaid } from '../src/lib/chart.js';

const table = '| Quarter | Sales | Costs |\n|---|---:|---:|\n| Q1 | 1,200 | 800 |\n| Q2 | 1500 | 900 |';

describe('chartToMermaid', () => {
  it('makes a bar chart with one bar series per column', () => {
    const chart = chartToMermaid(`title: Revenue\ny: EUR\n${table}`);
    expect(chart.source).toBe('xychart\n  title "Revenue"\n  x-axis ["Q1", "Q2"]\n  y-axis "EUR" 0 --> 2000\n  bar [1200, 1500]\n  line [800, 900]');
    expect(chart.series).toEqual(['Sales', 'Costs']);
  });

  it('rounds the top of a bar chart\'s axis', async () => {
    const { niceCeil } = await import('../src/lib/chart.js');
    expect([18, 230, 1, 0.42, 1000].map(niceCeil)).toEqual([20, 250, 1, 0.5, 1000]);
  });

  it('makes line charts and pies', () => {
    const line = chartToMermaid(`type: line\n${table}`).source;
    expect(line).toContain('  line [1200, 1500]\n  line [800, 900]');
    expect(line).not.toContain('y-axis');
    const pie = chartToMermaid(`type: pie\ntitle: Share\n${table}`);
    expect(pie.source).toBe('pie title Share\n  "Q1" : 1200\n  "Q2" : 1500');
  });

  it('replaces quotes Mermaid cannot escape', () => {
    expect(chartToMermaid('| a | b |\n|-|-|\n| The "big" one | 1 |').source).toContain(`["The 'big' one"]`);
  });

  it('explains what is wrong', () => {
    expect(() => chartToMermaid('type: radar\n' + table)).toThrow('Unknown chart type "radar"');
    expect(() => chartToMermaid('| a | b |\n|-|-|\n| x | lots |')).toThrow('"lots" in row "x", column "b" is not a number');
    expect(() => chartToMermaid('just words')).toThrow('Expected "type:"');
    expect(() => chartToMermaid('title: no table')).toThrow('Add a Markdown table');
    expect(() => chartToMermaid('type: pie\n| a | b |\n|-|-|\n| x | -1 |')).toThrow('negative');
  });
});
