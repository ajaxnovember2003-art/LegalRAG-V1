import test from 'node:test';
import assert from 'node:assert/strict';
import { actKey, sectionHeading } from './formatters.js';

test('answer headings read as plain sentences', () => {
  assert.equal(sectionHeading('ANSWER SUMMARY'), 'Short answer');
  assert.equal(sectionHeading('STATUTORY PROVISIONS (LAW SAYS)'), 'What the law says');
  assert.equal(sectionHeading('EXCEPTIONS & QUALIFICATIONS'), 'Exceptions & qualifications');
  assert.equal(sectionHeading('RELATED IPC PROVISIONS'), 'Related IPC provisions');
  assert.equal(sectionHeading('Bail (non-bailable offences)'), 'Bail (non-bailable offences)');
});

test('an Act code gives its colour key', () => {
  assert.equal(actKey('bnss-2023'), 'bnss');
  assert.equal(actKey(undefined), '');
});
