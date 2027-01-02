import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { beforeEach, describe, expect, test } from 'vitest';

const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');

let window;

beforeEach(() => {
  window = new JSDOM(html, { runScripts: 'dangerously' }).window;
});

const element = (id) => window.document.getElementById(id);
const listedSenders = () => [...window.document.querySelectorAll('#senders span')].map((label) => label.textContent);
const fromField = () => element('from-output').value;
const wordsField = () => element('words-output').value;
const status = () => [...window.document.querySelectorAll('[role=status]')].map((message) => message.textContent).join('');

function parse(text) {
  element('filter-input').value = text;
  element('parse').click();
}

function add(text) {
  element('new-sender').value = text;
  element('add-form').requestSubmit();
}

describe('parsing', () => {
  test.each([
    ['the text Gmail shows for a filter', 'Matches: (from:(a@example.com OR b@example.org)) Do this: Skip Inbox', ['a@example.com', 'b@example.org']],
    ['a list without outer parentheses', 'from:(a@example.com OR b@example.org)', ['a@example.com', 'b@example.org']],
    ['a list wrapped over lines', 'from:(a@example.com OR\n  b@example.org\nOR c@example.net)', ['a@example.com', 'b@example.org', 'c@example.net']],
    ['one sender without parentheses', 'Matches: from:a@example.com Do this: Delete it', ['a@example.com']],
    ['a From field', 'a@example.com OR b@example.org', ['a@example.com', 'b@example.org']],
    ['a From field in parentheses', '(a@example.com OR b@example.org)', ['a@example.com', 'b@example.org']],
    ['a From field with one sender', ' a@example.com\n', ['a@example.com']],
    ['a from: with bare senders after it', 'Matches: from:a@example.com OR b@example.org Do this: Star it', ['a@example.com', 'b@example.org']],
    ['a from: on every sender', '(from:a@example.com OR from:(b@example.org OR c@example.net))', ['a@example.com', 'b@example.org', 'c@example.net']],
    ['a group after a bare sender', 'from:a@example.com OR (b@example.org OR c@example.net)', ['a@example.com', 'b@example.org', 'c@example.net']],
    ['a bare sender before a from:', 'a@example.com OR from:(b@example.org OR c@example.net)', ['a@example.com', 'b@example.org', 'c@example.net']],
    ['braces', '{from:a@example.com from:{b@example.org c@example.net}}', ['a@example.com', 'b@example.org', 'c@example.net']],
    ['a name with a domain in it', 'from:(Example.com Team OR a@example.com)', ['Example.com Team', 'a@example.com']],
    ['a filter whose other conditions end in a colon, bare and in parentheses', 'subject:Re: from:(a@example.com) subject:(Re:)', ['a@example.com']],
    ['conditions joined by AND', 'from:example.com OR example.org AND has:attachment', ['example.com', 'example.org']],
    ['a sender with a stray comma', 'from:(a@example.com, OR b@example.org)', ['a@example.com', 'b@example.org']],
    ['a quoted name alone', '"Example Shop"', ['"Example Shop"']],
    ['nested lists', 'from:((a@example.com OR b@example.org) OR (c@example.net))', ['a@example.com', 'b@example.org', 'c@example.net']],
    ['doubled parentheses', 'from:((Jane Doe OR a@example.com))', ['Jane Doe', 'a@example.com']],
    [
      'a quoted name with syntax, a dash and an address in it',
      'from:("Shop (NZ) - b@example.org OR Co" OR a@example.com)',
      ['"Shop (NZ) - b@example.org OR Co"', 'a@example.com'],
    ],
    [
      'a list beside other conditions',
      'from:(a@example.com OR b@example.org) to:(c@example.net OR d) rfc822msgid:d@example.org -from:(e@example.org) -{from:f@example.org g} has:attachment',
      ['a@example.com', 'b@example.org'],
    ],
    ['names and domains', 'from:("Example Shop" OR *@example.com OR Jane Doe)', ['"Example Shop"', '*@example.com', 'Jane Doe']],
    ['the included senders beside excluded ones in a group', '(-from:(a@example.com) from:(b@example.org)) has:attachment', ['b@example.org']],
  ])('reads %s', (_description, text, expected) => {
    parse(text);
    expect(listedSenders()).toEqual(expected);
  });

  test.each([['from-output'], ['words-output']])('reads its own replacement in %s back unchanged', (output) => {
    const senders = ['Jane Doe', 'a@example.com', '"Example Shop"', '@example.org'];
    parse('Matches: (from:(Jane Doe OR a@example.com OR "Example Shop" OR @example.org))');
    const replacement = element(output).value;
    parse('from:(other@example.net)');
    parse(replacement);
    expect(listedSenders()).toEqual(senders);
    expect(element(output).value).toBe(replacement);
  });

  test('writes an unquoted name in parentheses beside other senders only', () => {
    parse('from:(Jane Doe)');
    expect(wordsField()).toBe('from:(Jane Doe)');
    add('a@example.com');
    expect(wordsField()).toBe('from:((Jane Doe) OR a@example.com)');
    expect(fromField()).toBe('(Jane Doe) OR a@example.com');
  });

  test.each([
    ['other conditions only', 'subject:(hello OR offer@example.com)'],
    ['free text', 'Skip Inbox, Apply label'],
    ['free text with an address in it', 'Please write to b@example.org today'],
    ['free text with a domain in it', 'See example.org for details'],
    ['addresses without OR between them', 'b@example.org c@example.net'],
    ['addresses joined by a comma', 'from:(b@example.org,c@example.net)'],
    ['domains with commas but no OR between them', 'from:(example.org, example.net,)'],
    ['names that must both match', 'from:(Jane AND Doe)'],
    ['AND between senders in braces', 'from:{b@example.org AND c@example.net}'],
    ['a from: with nothing after it', 'from: OR Jane'],
    ['a comma for a sender', 'from:(b@example.org OR ,)'],
    ['an address beside a from:', 'from:b@example.org c@example.net'],
    ['an address beside a name that is cut in two', 'from:Jane Doe OR b@example.org'],
    ['an address above a settings row without a from:', 'b@example.org Matches: subject:hello Do this: Delete it'],
    ['an operator with nothing after it', 'from:(b@example.org OR subject:)'],
    ['an empty list', 'from:()'],
    ['an empty list in braces', 'from:{}'],
    ['an address among other words', 'from:(Jane Doe b@example.org)'],
    ['only excluded senders', '-from:(b@example.org)'],
    ['excluded senders in a group', 'subject:(invoice) -{from:b@example.org} -(from:(c@example.net))'],
    ['excluded senders inside the list', 'from:(b@example.org OR -c@example.net)'],
    ['a nested group that is not a list', 'from:(b@example.org OR (c@example.net d@example.net))'],
    ['another condition among the senders', 'from:(b@example.org OR subject:hello OR from:c@example.net)'],
    ['another condition as an alternative', 'from:(b@example.org) OR subject:hello'],
    ['senders under another condition of the same filter', 'Matches: subject:(b@example.org OR c@example.net) Do this: Delete it'],
    ['an unopened parenthesis', 'Jane Doe) OR b@example.org'],
    ['a list cut off before its end', 'from:(b@example.org OR c@exam'],
    ['an OR with nothing before it', 'OR b@example.org'],
    ['an OR with nothing after it', 'b@example.org OR'],
    ['a filter that starts partway through', 'b@example.org OR c@example.net)\nDo this: Star it\nMatches: from:(d@example.com)\nDo this: Delete it'],
    [
      'a filter that starts partway through without a bracket',
      'b@example.org OR c@example.net Do this: Star it Matches: from:(d@example.com) Do this: Delete it',
    ],
    ['an excluded from: after a space', 'subject:hello - from:(b@example.org)'],
    ['an unpaired quote', 'b@example.org OR "'],
  ])('keeps the list and reports %s', (_description, text) => {
    parse('from:(a@example.com)');
    parse(text);
    expect(listedSenders()).toEqual(['a@example.com']);
    expect(status()).toContain('unchanged');
  });

  test('merges senders that differ only in case, or in quotes or brackets around an address, and says so', () => {
    parse('from:(a@example.com OR A@Example.com OR "a@example.com" OR <a@example.com> OR b@example.com)');
    expect(listedSenders()).toEqual(['a@example.com', 'b@example.com']);
    expect(status()).toContain('Merged 3 duplicates');
  });

  test('keeps a quoted name or pattern apart from the bare one', () => {
    parse(
      'from:("Jane" OR Jane OR "@example.org" OR @example.org OR "*@example.org" OR *@example.org OR "news@*.example.org" OR news@*.example.org)',
    );
    expect(listedSenders()).toEqual([
      '"Jane"',
      'Jane',
      '"@example.org"',
      '@example.org',
      '"*@example.org"',
      '*@example.org',
      '"news@*.example.org"',
      'news@*.example.org',
    ]);
  });

  test.each([
    ['two filters', 'Matches: from:(a@example.com)\nDo this: Forward to c@example.net\nMatches: from:(b@example.org)\nDo this: Delete it'],
    ['two filters copied from after the first label', 'from:(a@example.com) Do this: Star it Matches: from:(b@example.org) Do this: Delete it'],
    ['a later filter that cannot be read', 'Matches: from:(a@example.com) Do this: Star it Matches: from:(b OR subject:c) Do this: Delete it'],
    ['two conditions in one filter', 'from:(a@example.com) from:(b@example.org)'],
    [
      'filters of which an earlier one only excludes senders',
      'Filters\nMatches: subject:hello\nDo this: Star it\nMatches: -from:(c@example.net)\nDo this: Delete it\nMatches: from:(a@example.com)\nDo this: Star it',
    ],
  ])('reads only the first from: condition with senders of %s and says so', (_description, text) => {
    parse(text);
    expect(listedSenders()).toEqual(['a@example.com']);
    expect(status()).toContain('Only the first');
  });

  test.each([
    ['from:(a@example.com)', 'Read 1 sender.'],
    ['from:(a@example.com) AND from:(b@example.org)', 'Read 1 sender. Only the first from: condition with senders was read.'],
    ['from:(a@example.com) invoice', 'Read 1 sender. The other conditions of the filter are left out.'],
    ['from:(a@example.com) "b@example.org"', 'Read 1 sender. The other conditions of the filter are left out.'],
    ['from:(a@example.com) -from:(b@example.org)', 'Read 1 sender. The other conditions of the filter are left out.'],
    ['from:(a@example.com) (subject:hello OR -from:(b@example.org))', 'Read 1 sender. The other conditions of the filter are left out.'],
    ['from:(a@example.com) (-from:(b@example.org) -subject:(hello))', 'Read 1 sender. The other conditions of the filter are left out.'],
  ])('says exactly what it left out of %s', (text, expected) => {
    parse(text);
    expect(status()).toBe(expected);
  });

  test('shows pasted markup as text', () => {
    parse('from:(<img/src=x> OR a@example.com)');
    expect(listedSenders()[0]).toBe('<img/src=x>');
    expect(window.document.querySelector('#senders img')).toBeNull();
  });
});

describe('editing', () => {
  test('updates the replacement on add and remove', () => {
    parse('from:(a@example.com)');
    add('b@example.org OR "A@example.com"');
    add('Jane');
    expect(fromField()).toBe('a@example.com OR b@example.org OR Jane');
    window.document.querySelectorAll('#senders button')[2].click();
    window.document.querySelectorAll('#senders button')[1].click();
    expect(fromField()).toBe('a@example.com');
    window.document.querySelector('#senders button').click();
    expect(fromField()).toBe('');
    expect(wordsField()).toBe('');
  });

  test('says when an added sender is already listed', () => {
    parse('from:(a@example.com)');
    add('b@example.org OR "A@example.com"');
    expect(status()).toBe('Merged 1 duplicate.');
    add('Jane');
    expect(status()).toBe('');
    add('A@example.com');
    expect(status()).toBe('Already in the list.');
  });

  test.each([['b@example.org) subject:(x'], ['"Example Shop'], ['b@example.org c@example.net']])('refuses to add %s', (text) => {
    parse('from:(a@example.com)');
    add(text);
    expect(fromField()).toBe('a@example.com');
    expect(status()).toContain('unchanged');
  });

  test.each([
    ['to the top', 2, 0, ['c@example.com', 'a@example.com', 'b@example.com']],
    ['to the bottom', 0, 3, ['b@example.com', 'c@example.com', 'a@example.com']],
    ['down by one', 0, 2, ['b@example.com', 'a@example.com', 'c@example.com']],
    ['nowhere, above itself', 1, 1, ['a@example.com', 'b@example.com', 'c@example.com']],
    ['nowhere, below itself', 1, 2, ['a@example.com', 'b@example.com', 'c@example.com']],
  ])('moves a sender %s', (_description, fromIndex, insertionIndex, expected) => {
    parse('from:(a@example.com OR b@example.com OR c@example.com)');
    window.moveSender(fromIndex, insertionIndex);
    expect(listedSenders()).toEqual(expected);
    expect(fromField()).toBe(expected.join(' OR '));
  });
});

test.each([
  ['a@example.com', 'example.com'],
  ['a@mail.shop.example.com', 'example.com'],
  ['a@news.example.org.nz', 'example.org.nz'],
  ['a@example.govt.nz', 'example.govt.nz'],
  ['*@mail.example.com.au', 'example.com.au'],
  ['@Example.IO', 'example.io'],
  ['mail.example.co.uk', 'example.co.uk'],
  ['Jane Doe', 'jane doe'],
  ['"J.R.R. Doe"', 'j.r.r. doe'],
])('takes the base domain of %s as %s', (sender, expected) => {
  expect(window.baseDomain(sender)).toBe(expected);
});

test('sorts by base domain, then by sender', () => {
  parse('from:(z@example.org.nz OR b@mail.example.com OR a@other.org.nz OR a@example.com OR a@news.example.org.nz)');
  element('sort').click();
  expect(listedSenders()).toEqual(['a@example.com', 'b@mail.example.com', 'a@news.example.org.nz', 'z@example.org.nz', 'a@other.org.nz']);
});
