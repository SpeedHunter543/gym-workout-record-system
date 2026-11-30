import { describe, expect, test, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ConfirmButton, Empty, Modal, StatCard } from '../src/components/ui';
import { BarChart, Donut, LineChart, Ring } from '../src/components/charts';
import { AuthProvider } from '../src/context/AuthContext';
import { ToastProvider } from '../src/context/ToastContext';
import { Login, Register } from '../src/pages/Auth';
import { request, tokenStore } from '../src/api';
import { Dumbbell } from 'lucide-react';

const wrap = (ui) =>
  render(
    <MemoryRouter>
      <ToastProvider>
        <AuthProvider>{ui}</AuthProvider>
      </ToastProvider>
    </MemoryRouter>,
  );

const jsonResponse = (status, body) => Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });

describe('UI primitives', () => {
  test('ConfirmButton needs two clicks', async () => {
    const onConfirm = vi.fn();
    render(<ConfirmButton onConfirm={onConfirm} />);
    const btn = screen.getByRole('button', { name: 'Delete' });
    await userEvent.click(btn);
    expect(onConfirm).not.toHaveBeenCalled();
    expect(btn).toHaveTextContent('Confirm?');
    await userEvent.click(btn);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  test('Modal closes on Escape and close button', async () => {
    const onClose = vi.fn();
    render(<Modal title="Edit" onClose={onClose}>body</Modal>);
    expect(screen.getByRole('dialog', { name: 'Edit' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await userEvent.click(screen.getByLabelText('Close'));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  test('StatCard and Empty render content', () => {
    render(
      <>
        <StatCard icon={Dumbbell} label="Workouts" value="12" unit="total" />
        <Empty icon={Dumbbell} title="Nothing here" text="Add something" />
      </>,
    );
    expect(screen.getByText('Workouts')).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();
    expect(screen.getByText('Nothing here')).toBeInTheDocument();
  });
});

describe('Charts', () => {
  test('render SVG for data', () => {
    const { container } = render(
      <>
        <BarChart data={[{ label: 'A', value: 10 }, { label: 'B', value: 20 }]} />
        <LineChart data={[{ date: '2026-01-01', value: 50 }, { date: '2026-01-08', value: 60 }]} />
        <Donut data={[{ label: 'x', value: 1, color: 'red' }]} center={{ value: 1, label: 'sets' }} />
        <Ring value={42} />
      </>,
    );
    expect(container.querySelectorAll('svg').length).toBe(4);
    expect(screen.getByText('42%')).toBeInTheDocument();
  });

  test('LineChart renders nothing without data', () => {
    const { container } = render(<LineChart data={[]} />);
    expect(container.innerHTML).toBe('');
  });
});

describe('API client', () => {
  beforeEach(() => vi.restoreAllMocks());

  test('sends bearer token and parses JSON', async () => {
    tokenStore.set('abc');
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(() => jsonResponse(200, { ok: 1 }));
    await expect(request('/x')).resolves.toEqual({ ok: 1 });
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Bearer abc');
  });

  test('throws ApiError with first validation message', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => jsonResponse(400, { error: 'Validation failed', details: [{ message: 'Name too short' }] }));
    await expect(request('/x', { method: 'POST', body: {} })).rejects.toMatchObject({ message: 'Name too short', status: 400 });
  });

  test('401 clears the stored token', async () => {
    tokenStore.set('expired');
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => jsonResponse(401, { error: 'Invalid' }));
    await expect(request('/workouts')).rejects.toThrow();
    expect(tokenStore.get()).toBeNull();
  });
});

describe('Auth pages', () => {
  beforeEach(() => vi.restoreAllMocks());

  test('Login shows server error message', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => jsonResponse(401, { error: 'Invalid email or password' }));
    wrap(<Login />);
    await userEvent.type(screen.getByLabelText('Email'), 'a@b.com');
    await userEvent.type(screen.getByLabelText('Password'), 'wrongpass1');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
  });

  test('Login stores token on success', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => jsonResponse(200, { token: 'tok123', user: { _id: '1', name: 'Q' } }));
    wrap(<Login />);
    await userEvent.type(screen.getByLabelText('Email'), 'a@b.com');
    await userEvent.type(screen.getByLabelText('Password'), 'Passw0rd1');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    await waitFor(() => expect(tokenStore.get()).toBe('tok123'));
  });

  test('Register validates matching passwords client-side', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch');
    wrap(<Register />);
    await userEvent.type(screen.getByLabelText('Full name'), 'Qais');
    await userEvent.type(screen.getByLabelText('Email'), 'q@b.com');
    await userEvent.type(screen.getByLabelText('Password'), 'Passw0rd1');
    await userEvent.type(screen.getByLabelText('Confirm password'), 'Different1');
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Passwords do not match');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
