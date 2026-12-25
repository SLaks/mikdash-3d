import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from '../src/App';

describe('App UI interactions', () => {
  it('renders Mishkan 3D Visualizer and handles graceful WebGL fallback in jsdom', () => {
    render(<App />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Mishkan 3D Visualizer'
    );
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
      'Mizbeach HaNechoshes & Kevesh'
    );
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('toggles between English (ltr) and Hebrew (rtl) while keeping Hebrew terms', () => {
    const { container } = render(<App />);
    const shell = container.querySelector('.app-shell');
    expect(shell).toHaveAttribute('dir', 'ltr');

    fireEvent.click(screen.getByRole('button', { name: 'עברית' }));
    expect(shell).toHaveAttribute('dir', 'rtl');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'מדמה המשכן התלת־ממדי'
    );

    fireEvent.click(screen.getByRole('button', { name: 'EN' }));
    expect(shell).toHaveAttribute('dir', 'ltr');
  });

  it('switches amah standard, layers, explode slider, tabs, and mefarshim opinions', () => {
    render(<App />);

    // Amah standard toggle (5x5 altar -> two 2.88 m entries under Chazon Ish 0.576 m/amah)
    fireEvent.click(screen.getByRole('button', { name: 'Chazon Ish' }));
    expect(screen.getAllByText(/2\.88 m/).length).toBeGreaterThanOrEqual(2);

    // Camera preset buttons
    fireEvent.click(screen.getByRole('button', { name: 'Kodesh HaKodashim' }));
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));

    // Explode roof slider
    const slider = screen.getByLabelText(/Exploded Roof Layers/i);
    fireEvent.change(slider, { target: { value: '60' } });
    expect(screen.getByText('60%')).toBeInTheDocument();

    // Layer toggle
    const tachashBtn = screen.getByRole('button', { name: /Tachash & Eilim/i });
    expect(tachashBtn).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(tachashBtn);
    expect(tachashBtn).toHaveAttribute('aria-pressed', 'false');

    // Select another component
    fireEvent.click(screen.getByRole('button', { name: /Aron HaBris & Kapores/i }));
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Aron HaBris');

    // Opinions tab & toggle
    fireEvent.click(screen.getByRole('button', { name: /Mefarshim & Opinions/i }));
    const yehudaBtn = screen.getByRole('button', { name: /R' Yehuda/i });
    fireEvent.click(yehudaBtn);
    expect(yehudaBtn).toHaveAttribute('aria-pressed', 'true');

    // Sources tab
    fireEvent.click(screen.getByRole('button', { name: 'Sources' }));
    expect(screen.getByText(/Verified Primary Sources/i)).toBeInTheDocument();

    // Invariants tab
    fireEvent.click(screen.getByRole('button', { name: 'Invariants' }));
    expect(screen.getByText(/Halachic Mizbeach kevesh/i)).toBeInTheDocument();
  });
});
