import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { beforeEach, describe, expect, test } from 'vitest';

const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');

let window;

beforeEach(() => {
  window = new JSDOM(html, { runScripts: 'dangerously' }).window;
});

const element = (id) => window.document.getElementById(id);
const listedSenders = () => [...window.document.querySelectorAll('#senders span')].map((name) => name.textContent);
const fromField = () => element('from-output').value;
const wordsField = () => element('words-output').value;
const status = () => element('status').textContent;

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
    ['nested lists', 'from:((a@example.com OR b@example.org) OR (c@example.net))', ['a@example.com', 'b@example.org', 'c@example.net']],
    ['doubled parentheses', 'from:((Jane Doe OR a@example.com))', ['Jane Doe', 'a@example.com']],
    ['a quoted name with syntax in it', 'from:("Shop (NZ) OR Co" OR a@example.com)', ['"Shop (NZ) OR Co"', 'a@example.com']],
    [
      'a list beside other conditions',
      'from:(a@example.com OR b@example.org) subject:(c OR d) -from:(e@example.org)',
      ['a@example.com', 'b@example.org'],
    ],
    ['names and domains', 'from:("Example Shop" OR *@example.com OR Jane Doe)', ['"Example Shop"', '*@example.com', 'Jane Doe']],
    ['the included senders beside excluded ones', '(-from:(a@example.com) from:(b@example.org))', ['b@example.org']],
  ])('reads %s', (_description, text, expected) => {
    parse(text);
    expect(listedSenders()).toEqual(expected);
  });

  test('reads both of its own outputs back unchanged', () => {
    parse('Matches: (from:(a@example.com OR "Example Shop" OR Jane Doe OR @example.org))');
    const [from, words] = [fromField(), wordsField()];
    expect(from).toBe('a@example.com OR "Example Shop" OR Jane Doe OR @example.org');
    expect(words).toBe(`from:(${from})`);
    parse(from);
    expect(fromField()).toBe(from);
    parse(words);
    expect(wordsField()).toBe(words);
  });

  test.each([
    ['other conditions only', 'subject:(hello OR offer@example.com)'],
    ['free text', 'Skip Inbox, Apply label'],
    ['an empty list', 'from:()'],
    ['only excluded senders', '-from:(b@example.org)'],
    ['excluded senders inside the list', 'from:(b@example.org OR -c@example.net)'],
    ['a nested group that is not a list', 'from:(b@example.org OR (c@example.net d@example.net))'],
    ['another condition inside the group', '(b@example.org OR subject:hello)'],
    ['an unopened bracket', 'b@example.org) OR c@example.net'],
  ])('keeps the list and reports %s', (_description, text) => {
    parse('from:(a@example.com)');
    parse(text);
    expect(listedSenders()).toEqual(['a@example.com']);
    expect(status()).toContain('unchanged');
  });

  test('merges senders that differ only in case and says so', () => {
    parse('from:(a@example.com OR A@Example.com OR b@example.com)');
    expect(listedSenders()).toEqual(['a@example.com', 'b@example.com']);
    expect(status()).toContain('Merged 1 duplicate');
  });

  test('says when it reads only one of several conditions', () => {
    parse('from:(a@example.com)\nfrom:(b@example.org)');
    expect(listedSenders()).toEqual(['a@example.com']);
    expect(status()).toContain('Only one of 2');
  });

  test('shows pasted markup as text', () => {
    parse('from:(<img/src=x> OR a@example.com)');
    expect(listedSenders()[0]).toBe('<img/src=x>');
    expect(window.document.querySelector('#senders img')).toBeNull();
  });
});

describe('editing', () => {
  test('updates the new filter on add and remove', () => {
    parse('from:(a@example.com)');
    add('b@example.org OR A@example.com');
    expect(fromField()).toBe('a@example.com OR b@example.org');
    window.document.querySelector('#senders button').click();
    expect(fromField()).toBe('b@example.org');
    window.document.querySelector('#senders button').click();
    expect(fromField()).toBe('');
    expect(wordsField()).toBe('');
  });

  test('refuses a sender that would break the filter', () => {
    parse('from:(a@example.com)');
    add('b@example.org) subject:(x');
    expect(fromField()).toBe('a@example.com');
    expect(status()).toContain('unchanged');
  });

  test.each([
    ['to the top', 2, 0, ['c@x.com', 'a@x.com', 'b@x.com']],
    ['to the bottom', 0, 3, ['b@x.com', 'c@x.com', 'a@x.com']],
    ['down by one', 0, 2, ['b@x.com', 'a@x.com', 'c@x.com']],
    ['nowhere', 1, 2, ['a@x.com', 'b@x.com', 'c@x.com']],
  ])('moves a sender %s', (_description, fromIndex, insertionIndex, expected) => {
    parse('from:(a@x.com OR b@x.com OR c@x.com)');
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
])('takes the base domain of %s as %s', (sender, expected) => {
  expect(window.baseDomain(sender)).toBe(expected);
});

test('sorts by base domain, then by sender', () => {
  parse('from:(z@example.org.nz OR b@mail.example.com OR a@other.org.nz OR a@example.com OR a@news.example.org.nz)');
  element('sort').click();
  expect(listedSenders()).toEqual(['a@example.com', 'b@mail.example.com', 'a@news.example.org.nz', 'z@example.org.nz', 'a@other.org.nz']);
});
