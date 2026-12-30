/*
Port of the layout of d3-sankey 0.12.3, https://github.com/d3/d3-sankey

Copyright 2015, Mike Bostock
All rights reserved.

Redistribution and use in source and binary forms, with or without modification,
are permitted provided that the following conditions are met:

* Redistributions of source code must retain the above copyright notice, this
  list of conditions and the following disclaimer.

* Redistributions in binary form must reproduce the above copyright notice,
  this list of conditions and the following disclaimer in the documentation
  and/or other materials provided with the distribution.

* Neither the name of the author nor the names of contributors may be used to
  endorse or promote products derived from this software without specific prior
  written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND
ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED
WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT OWNER OR CONTRIBUTORS BE LIABLE FOR
ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES
(INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES;
LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON
ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS
SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
*/

import type {LayoutOptions, SankeyLink, SankeyNode} from './types.js';

const Align: Record<LayoutOptions['align'], (n: SankeyNode, last: number) => number> = {
  left: n => n.depth,
  right: (n, last) => last - n.height,
  justify: (n, last) => n.out.length ? n.depth : last,
  center: n => n.in.length ? n.depth
    : n.out.length ? Math.min(...n.out.map(l => l.target.depth)) - 1
    : 0
};

const byTop = (a: SankeyNode, b: SankeyNode) => a.y0 - b.y0;
const bySource = (a: SankeyLink, b: SankeyLink) => byTop(a.source, b.source) || a.index - b.index;
const byTarget = (a: SankeyLink, b: SankeyLink) => byTop(a.target, b.target) || a.index - b.index;

/** Sets the positions of the nodes and their links, and returns the number of links that close a cycle. */
export default function layout(nodes: SankeyNode[], _: LayoutOptions) {
  // Choose back edges in input order, before sorting rows within columns.
  const cycles = markCycles(nodes);
  if (_.sort) nodes.sort(_.sort);
  const columns = assignColumns(nodes, _),
        rows = Math.max(...columns.map(c => c.length)),
        gap = Math.min(_.nodePadding, rows > 1 ? _.height / (rows - 1) : Infinity);

  placeNodes(columns, gap, _.height);
  for (let i = 0; i < _.iterations; ++i) {
    const alpha = Math.pow(0.99, i),
          beta = Math.max(1 - alpha, (i + 1) / _.iterations);
    for (let c = columns.length - 2; c >= 0; --c) relax(columns[c], 'out', alpha, beta);
    for (let c = 1; c < columns.length; ++c) relax(columns[c], 'in', alpha, beta);
  }
  placeLinks(nodes);
  return cycles;

  function relax(column: SankeyNode[], side: 'in' | 'out', alpha: number, beta: number) {
    for (const n of column) {
      let y = 0, w = 0;
      for (const l of n[side]) {
        if (l.cyclic) continue;
        const v = l.value * (l.target.column - l.source.column);
        y += (side === 'in' ? targetTop(l, gap) : sourceTop(l, gap)) * v;
        w += v;
      }
      if (w > 0) {
        move(n, (y / w - n.y0) * alpha);
        n.in.forEach(l => l.source.out.sort(byTarget));
        n.out.forEach(l => l.target.in.sort(bySource));
      }
    }
    if (!_.sort) column.sort(byTop);
    separate(column, gap, _.height, beta);
  }
}

function move(n: SankeyNode, dy: number) {
  n.y0 += dy;
  n.y1 += dy;
}

// The depth of the nodes ignores the links that close a cycle, d3-sankey throws an error
function markCycles(nodes: SankeyNode[]) {
  const state = new Map<SankeyNode, 'open' | 'done'>();
  let count = 0;
  for (const root of nodes) {
    if (state.has(root)) continue;
    const stack: [SankeyNode, number][] = [[root, 0]];
    state.set(root, 'open');
    while (stack.length) {
      const top = stack[stack.length - 1], link = top[0].out[top[1]++];
      if (!link) {
        state.set(top[0], 'done');
        stack.pop();
      } else if (state.get(link.target) === 'open') {
        link.cyclic = true;
        ++count;
      } else if (!state.has(link.target)) {
        state.set(link.target, 'open');
        stack.push([link.target, 0]);
      }
    }
  }
  return count;
}

function assignColumns(nodes: SankeyNode[], _: LayoutOptions) {
  longestPath(nodes, 'depth', 'in', 'out', 'target');
  longestPath(nodes, 'height', 'out', 'in', 'source');
  const last = Math.max(...nodes.map(n => n.depth)),
        step = last ? (_.width - _.nodeWidth) / last : 0,
        columns: SankeyNode[][] = Array.from({length: last + 1}, () => []);
  for (const n of nodes) {
    n.column = Math.max(0, Math.min(last, Align[_.align](n, last)));
    n.x0 = n.column * step;
    n.x1 = n.x0 + _.nodeWidth;
    columns[n.column].push(n);
  }
  return columns.filter(c => c.length);
}

function longestPath(
  nodes: SankeyNode[],
  key: 'depth' | 'height',
  before: 'in' | 'out',
  after: 'in' | 'out',
  end: 'source' | 'target'
) {
  const open = (l: SankeyLink) => !l.cyclic,
        wait = new Map(nodes.map(n => [n, n[before].filter(open).length])),
        queue = nodes.filter(n => !wait.get(n));
  nodes.forEach(n => n[key] = 0);
  for (const n of queue) {
    for (const l of n[after].filter(open)) {
      const m = l[end];
      m[key] = Math.max(m[key], n[key] + 1);
      const count = wait.get(m)! - 1;
      wait.set(m, count);
      if (!count) queue.push(m);
    }
  }
}

function placeNodes(columns: SankeyNode[][], gap: number, height: number) {
  const k = Math.min(...columns.map(c => {
    const sum = c.reduce((sum, n) => sum + n.value, 0);
    return sum ? (height - (c.length - 1) * gap) / sum : Infinity;
  }));
  for (const column of columns) {
    let y = 0;
    for (const n of column) {
      n.y0 = y;
      n.y1 = y + (n.value && n.value * k);
      n.out.forEach(l => l.width = l.value && l.value * k);
      y = n.y1 + gap;
    }
    const rest = (height - y + gap) / (column.length + 1);
    column.forEach((n, i) => move(n, rest * (i + 1)));
    column.forEach(sortLinks);
  }
}

function sortLinks(n: SankeyNode) {
  n.out.sort(byTarget);
  n.in.sort(bySource);
}

function separate(column: SankeyNode[], gap: number, height: number, alpha: number) {
  const mid = column.length >> 1, n = column[mid];
  up(mid - 1, n.y0 - gap, alpha);
  down(mid + 1, n.y1 + gap, alpha);
  up(column.length - 1, height, alpha);
  down(0, 0, alpha);

  function down(i: number, y: number, alpha: number) {
    for (; i < column.length; ++i) {
      const dy = (y - column[i].y0) * alpha;
      if (dy > 1e-6) move(column[i], dy);
      y = column[i].y1 + gap;
    }
  }

  function up(i: number, y: number, alpha: number) {
    for (; i >= 0; --i) {
      const dy = (column[i].y1 - y) * alpha;
      if (dy > 1e-6) move(column[i], -dy);
      y = column[i].y0 - gap;
    }
  }
}

function targetTop({source, target}: SankeyLink, gap: number) {
  let y = source.y0 - (source.out.length - 1) * gap / 2;
  for (const l of source.out) {
    if (l.target === target) break;
    y += l.width + gap;
  }
  for (const l of target.in) {
    if (l.source === source) break;
    y -= l.width;
  }
  return y;
}

function sourceTop({source, target}: SankeyLink, gap: number) {
  let y = target.y0 - (target.in.length - 1) * gap / 2;
  for (const l of target.in) {
    if (l.source === source) break;
    y += l.width + gap;
  }
  for (const l of source.out) {
    if (l.target === target) break;
    y -= l.width;
  }
  return y;
}

// d3-sankey does not sort the links after the last move of the nodes
function placeLinks(nodes: SankeyNode[]) {
  nodes.forEach(sortLinks);
  for (const n of nodes) {
    let y = n.y0;
    for (const l of n.out) {
      l.width = n.value && (l.value / n.value) * (n.y1 - n.y0);
      l.x0 = n.x1;
      l.y0 = y + l.width / 2;
      y += l.width;
    }
  }
  for (const n of nodes) {
    let y = n.y0;
    for (const l of n.in) {
      l.x1 = n.x0;
      l.y1 = y + l.width / 2;
      y += l.width;
    }
  }
}
