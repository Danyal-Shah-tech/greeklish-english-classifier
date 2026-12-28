'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';

import { authClient } from '@/lib/account-client';

import { Modal } from './Modal';

export function DropKept({ id, name }: { id: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const router = useRouter();

  async function remove() {
    const response = await fetch(`/api/kept/${id}`, { method: 'DELETE' }).catch(() => null);
    if (response?.ok || response?.status === 404) {
      setOpen(false);
      router.refresh();
    } else {
      setProblem('It couldn’t be deleted. Try again in a minute.');
    }
  }

  return (
    <>
      <button type="button" className="as-link" onClick={() => setOpen(true)} aria-label={`Delete ${name}`}>
        Delete
      </button>
      <Modal open={open} onClose={() => setOpen(false)} label="Delete this message">
        <div className="trouble">
          <h2>Delete this message?</h2>
          <p>
            <bdi>{name}</bdi> will be gone for good.
          </p>
          <p className="problem" role="alert">
            {problem}
          </p>
          <div className="actions">
            <button type="button" className="button" onClick={remove}>
              Delete it
            </button>
            <button type="button" className="button button-white" onClick={() => setOpen(false)}>
              Keep it
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}

export function DeleteAccount() {
  const [open, setOpen] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const router = useRouter();

  async function remove(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get('password'));
    const { error } = await authClient.deleteUser({ password });
    if (error) return setProblem(error.status === 429 ? 'Too many tries. Wait a minute, then try again.' : "That password isn't right.");
    setOpen(false);
    router.push('/');
    router.refresh();
  }

  return (
    <div className="leave small">
      <button type="button" className="as-link" onClick={() => setOpen(true)}>
        Delete my account
      </button>
      <Modal open={open} onClose={() => setOpen(false)} label="Delete my account">
        <form className="sign-in" onSubmit={remove}>
          <h2>Delete your account?</h2>
          <p>Your account and everything you kept, words too, will be gone for good.</p>
          <label>
            Your password
            <input name="password" type="password" autoComplete="current-password" required />
          </label>
          <p className="problem" role="alert">
            {problem}
          </p>
          <button type="submit" className="button">
            Delete my account
          </button>
        </form>
      </Modal>
    </div>
  );
}
