// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AnswerCard from './AnswerCard';
import api from '../services/api';

const result = {
  question: 'What is the punishment for murder?',
  answer: 'Section 103 of the BNS applies.',
  sources: [],
  verification: {
    overall_status: 'verified',
    supported_sections_count: 1,
    cited_sections: ['Section 103'],
    checks: [],
    citations: [
      {
        section: 'Section 103',
        section_num: '103',
        statute_code: 'bns-2023',
        statute_name: 'Bharatiya Nyaya Sanhita, 2023',
        statute_short: 'BNS 2023',
        gazette_page: 'Page 32',
        status: 'verified',
        status_label: 'Verified',
        evidence_snippet: 'Whoever commits murder',
      },
    ],
  },
};

let post;

beforeEach(() => {
  post = vi.spyOn(api, 'post');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function fillAndSubmit(note = 'Wrong page') {
  render(
    <MemoryRouter>
      <AnswerCard result={result} />
    </MemoryRouter>
  );
  fireEvent.click(screen.getByRole('button', { name: 'Report Issue' }));
  fireEvent.change(screen.getByLabelText('Describe the problem'), { target: { value: note } });
  fireEvent.click(screen.getByRole('button', { name: 'Submit Report' }));
}

test('shows success only after the backend confirms the save', async () => {
  let confirm;
  post.mockReturnValue(new Promise((resolve) => { confirm = resolve; }));
  fillAndSubmit();

  expect(screen.getByRole('button', { name: 'Saving…' }).disabled).toBe(true);
  expect(screen.queryByText(/report saved/i)).toBeNull();

  confirm({ data: { id: 1, created_at: '2026-01-01T00:00:00+00:00' } });
  expect(await screen.findByText(/report saved/i)).toBeTruthy();
  expect(screen.queryByLabelText('Describe the problem')).toBeNull();

  expect(post).toHaveBeenCalledTimes(1);
  const [url, body] = post.mock.calls[0];
  expect(url).toBe('/api/reports');
  expect(body).toEqual({
    question: result.question,
    answer: result.answer,
    citations: result.verification.citations,
    note: 'Wrong page',
  });
});

test.each([
  ['the backend rejects it', () => Promise.reject({ response: { status: 500 } }), /was not saved/i],
  ['the backend is unreachable', () => Promise.reject(new Error('Network Error')), /could not confirm/i],
  ['the response has no report id', () => Promise.resolve({ data: '<!doctype html>' }), /could not confirm/i],
])('shows an error and keeps the note when %s', async (_name, respond, message) => {
  post.mockImplementation(respond);
  fillAndSubmit();

  expect((await screen.findByRole('alert')).textContent).toMatch(message);
  expect(screen.queryByText(/report saved/i)).toBeNull();
  expect(screen.getByLabelText('Describe the problem').value).toBe('Wrong page');
  expect(screen.getByRole('button', { name: 'Submit Report' }).disabled).toBe(false);
});
