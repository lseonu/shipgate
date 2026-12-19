// Plain-text helpers for Atlassian Document Format (ADF) descriptions.

const BLOCK_TYPES = new Set([
  'paragraph', 'heading', 'listItem', 'tableRow', 'codeBlock', 'blockquote', 'panel',
]);

export function adfToText(doc) {
  if (doc == null) return '';
  if (typeof doc === 'string') return doc;
  const lines = [];
  let current = '';
  const flush = () => {
    if (current.trim()) lines.push(current.trim());
    current = '';
  };
  const walk = (node) => {
    if (!node || typeof node !== 'object') return;
    if (node.type === 'text') current += node.text ?? '';
    else if (node.type === 'hardBreak') flush();
    if (Array.isArray(node.content)) {
      for (const child of node.content) walk(child);
    }
    if (BLOCK_TYPES.has(node.type)) flush();
  };
  walk(doc);
  flush();
  return lines.join('\n');
}

function nodeText(node) {
  return adfToText({ type: 'doc', content: [node] });
}

/** True when the doc has a heading (or a paragraph that starts with) the given text. */
export function hasHeading(doc, headingText) {
  if (doc == null || !headingText) return false;
  const needle = headingText.trim().toLowerCase();
  if (typeof doc === 'string') {
    return doc.split('\n').some((l) => l.replace(/^[#*\s]+/, '').toLowerCase().startsWith(needle));
  }
  let found = false;
  const walk = (node) => {
    if (found || !node || typeof node !== 'object') return;
    if (node.type === 'heading' || node.type === 'paragraph') {
      const text = nodeText(node).replace(/^[#*\s]+/, '').toLowerCase();
      if (text.startsWith(needle)) {
        found = true;
        return;
      }
    }
    if (Array.isArray(node.content)) node.content.forEach(walk);
  };
  walk(doc);
  return found;
}
