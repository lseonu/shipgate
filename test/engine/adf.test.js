import { adfToText, hasHeading } from '../../src/engine/adf.js';
import { adfDoc } from '../helpers.js';

describe('adfToText', () => {
  test('null and undefined give empty string', () => {
    expect(adfToText(null)).toBe('');
    expect(adfToText(undefined)).toBe('');
  });
  test('a plain string passes through', () => expect(adfToText('hello')).toBe('hello'));
  test('paragraphs become lines', () => {
    const doc = { type: 'doc', content: [adfDoc('one').content[0], adfDoc('two').content[0]] };
    expect(adfToText(doc)).toBe('one\ntwo');
  });
  test('nested bullet list inside a panel extracts all text', () => {
    const li = (t) => ({ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: t }] }] });
    const doc = { type: 'doc', content: [{ type: 'panel', content: [{ type: 'bulletList', content: [li('alpha'), li('beta')] }] }] };
    expect(adfToText(doc)).toBe('alpha\nbeta');
  });
  test('hardBreak splits lines', () => {
    const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'a' }, { type: 'hardBreak' }, { type: 'text', text: 'b' }] }] };
    expect(adfToText(doc)).toBe('a\nb');
  });
});

describe('hasHeading', () => {
  test('matches a heading case-insensitively', () => expect(hasHeading(adfDoc('x', 'Acceptance Criteria'), 'acceptance criteria')).toBe(true));
  test('false without the heading', () => expect(hasHeading(adfDoc('just text'), 'acceptance criteria')).toBe(false));
  test('matches a bold paragraph that starts with the text', () => {
    const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Acceptance criteria:', marks: [{ type: 'strong' }] }] }] };
    expect(hasHeading(doc, 'Acceptance criteria')).toBe(true);
  });
  test('works on wiki-style strings and null', () => {
    expect(hasHeading('## Acceptance criteria\n- x', 'acceptance criteria')).toBe(true);
    expect(hasHeading(null, 'acceptance criteria')).toBe(false);
  });
});
