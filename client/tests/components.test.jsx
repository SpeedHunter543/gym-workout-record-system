import { expect } from 'chai';
import sinon from 'sinon';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { Dumbbell } from 'lucide-react';
import { ConfirmButton, Empty, Modal, StatCard } from '../src/components/ui.jsx';
import { AuthProvider } from '../src/context/AuthContext.jsx';
import { ToastProvider } from '../src/context/ToastContext.jsx';
import { Login, Register } from '../src/pages/Auth.jsx';
import { request, tokenStore } from '../src/api.js';

const wrap = (ui) =>
  render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ToastProvider>
        <AuthProvider>{ui}</AuthProvider>
      </ToastProvider>
    </MemoryRouter>,
  );

// A fake fetch Response object (a test double for the real network)
const jsonResponse = (status, body) => Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });

afterEach(() => {
  cleanup();
  sinon.restore();
  localStorage.clear();
});

describe('UI components (unit)', () => {
  it('ConfirmButton needs two clicks before it deletes', async () => {
    const onConfirm = sinon.fake();
    render(<ConfirmButton onConfirm={onConfirm} />);
    const btn = screen.getByRole('button', { name: 'Delete' });
    await userEvent.click(btn);
    expect(onConfirm.called).to.equal(false);
    expect(btn.textContent).to.include('Confirm?');
    await userEvent.click(btn);
    expect(onConfirm.calledOnce).to.equal(true);
  });

  it('Modal closes on Escape and on the close button', async () => {
    const onClose = sinon.fake();
    render(<Modal title="Edit" onClose={onClose}>body</Modal>);
    expect(screen.getByRole('dialog', { name: 'Edit' })).to.exist;
    await userEvent.keyboard('{Escape}');
    await userEvent.click(screen.getByLabelText('Close'));
    expect(onClose.callCount).to.equal(2);
  });

  it('StatCard and Empty show their text', () => {
    render(
      <>
        <StatCard icon={Dumbbell} label="Workouts" value="12" unit="total" />
        <Empty icon={Dumbbell} title="Nothing here" text="Add something" />
      </>,
    );
    expect(screen.getByText('Workouts')).to.exist;
    expect(screen.getByText('12')).to.exist;
    expect(screen.getByText('Nothing here')).to.exist;
  });
});

describe('API client (unit, fetch stubbed with Sinon)', () => {
  it('sends the bearer token and parses JSON', async () => {
    tokenStore.set('abc');
    const fetchStub = sinon.stub(globalThis, 'fetch').callsFake(() => jsonResponse(200, { ok: 1 }));
    const data = await request('/x');
    expect(data).to.deep.equal({ ok: 1 });
    expect(fetchStub.firstCall.args[1].headers.Authorization).to.equal('Bearer abc');
  });

  it('throws an error with the first validation message', async () => {
    sinon.stub(globalThis, 'fetch').callsFake(() => jsonResponse(400, { error: 'Validation failed', details: [{ message: 'Name too short' }] }));
    const err = await request('/x', { method: 'POST', body: {} }).catch((e) => e);
    expect(err.message).to.equal('Name too short');
    expect(err.status).to.equal(400);
  });

  it('a 401 response clears the stored token', async () => {
    tokenStore.set('expired');
    sinon.stub(globalThis, 'fetch').callsFake(() => jsonResponse(401, { error: 'Invalid' }));
    await request('/workouts').catch(() => {});
    expect(tokenStore.get()).to.equal(null);
  });
});

describe('Login and Register pages (unit)', () => {
  it('Login shows the server error message', async () => {
    sinon.stub(globalThis, 'fetch').callsFake(() => jsonResponse(401, { error: 'Invalid email or password' }));
    wrap(<Login />);
    await userEvent.type(screen.getByLabelText('Email'), 'a@b.com');
    await userEvent.type(screen.getByLabelText('Password'), 'wrongpass1');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).to.include('Invalid email or password');
  });

  it('Login stores the token on success', async () => {
    sinon.stub(globalThis, 'fetch').callsFake(() => jsonResponse(200, { token: 'tok123', user: { _id: '1', name: 'Q' } }));
    wrap(<Login />);
    await userEvent.type(screen.getByLabelText('Email'), 'a@b.com');
    await userEvent.type(screen.getByLabelText('Password'), 'Passw0rd1');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    await waitFor(() => expect(tokenStore.get()).to.equal('tok123'));
  });

  it('Register checks that both passwords match before calling the API', async () => {
    const fetchStub = sinon.stub(globalThis, 'fetch');
    wrap(<Register />);
    await userEvent.type(screen.getByLabelText('Full name'), 'Qais');
    await userEvent.type(screen.getByLabelText('Email'), 'q@b.com');
    await userEvent.type(screen.getByLabelText('Password'), 'Passw0rd1');
    await userEvent.type(screen.getByLabelText('Confirm password'), 'Different1');
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).to.include('Passwords do not match');
    expect(fetchStub.called).to.equal(false);
  });
});
