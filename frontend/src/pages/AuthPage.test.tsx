import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '../context/AuthContext';
import AuthPage from './AuthPage';

function renderAuthPage(overrides: Partial<AuthContextValue> = {}) {
  const value: AuthContextValue = {
    user: null,
    token: null,
    loading: false,
    login: vi.fn().mockResolvedValue(undefined),
    register: vi.fn().mockResolvedValue(undefined),
    logout: vi.fn(),
    ...overrides,
  };

  return {
    ...render(
      <MemoryRouter>
        <AuthContext.Provider value={value}>
          <AuthPage />
        </AuthContext.Provider>
      </MemoryRouter>
    ),
    value,
  };
}

describe('AuthPage', () => {
  it('submits login credentials and calls login()', async () => {
    const user = userEvent.setup();
    const { value } = renderAuthPage();

    await user.type(screen.getByLabelText(/email/i), 'alice@example.com');
    await user.type(screen.getByLabelText(/password/i), 'password123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(value.login).toHaveBeenCalledWith('alice@example.com', 'password123');
    });
  });

  it('switches to registration mode and calls register() with optional adminCode', async () => {
    const user = userEvent.setup();
    const { value } = renderAuthPage();

    await user.click(screen.getByRole('button', { name: /create account/i }));

    await user.type(screen.getByLabelText(/full name/i), 'Meghraj');
    await user.type(screen.getByLabelText(/email/i), 'meghraj@example.com');
    await user.type(screen.getByLabelText(/password/i), 'secret123');
    await user.type(screen.getByLabelText(/admin invite code/i), 'INVITE-1');
    await user.click(screen.getByRole('button', { name: /register/i }));

    await waitFor(() => {
      expect(value.register).toHaveBeenCalledWith({
        name: 'Meghraj',
        email: 'meghraj@example.com',
        password: 'secret123',
        adminCode: 'INVITE-1',
      });
    });
  });

  it('displays server error message when login fails', async () => {
    const user = userEvent.setup();
    renderAuthPage({
      login: vi.fn().mockRejectedValue(new Error('Invalid email or password')),
    });

    await user.type(screen.getByLabelText(/email/i), 'bad@example.com');
    await user.type(screen.getByLabelText(/password/i), 'wrong');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText('Invalid email or password')).toBeInTheDocument();
  });
});
