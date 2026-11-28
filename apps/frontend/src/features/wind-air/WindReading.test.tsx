import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { WindReading } from './WindReading';

function renderReading(speed: number, gusts: number | null = null, directionDegrees: number | null = 90) {
  return render(<WindReading speed={speed} gusts={gusts} directionDegrees={directionDegrees} />);
}

describe('WindReading', () => {
  it('muestra la rosa, la velocidad, la dirección y las rachas', () => {
    renderReading(12.6, 24.1);

    const wind = screen.getByRole('region', { name: 'Viento' });
    expect(within(wind).getByRole('img', { name: 'Viento del E (90°)' })).toBeInTheDocument();
    expect(within(wind).getByText('13')).toBeInTheDocument();
    expect(within(wind).getByText('Dirección E')).toBeInTheDocument();
    expect(within(wind).getByText('Rachas 24 km/h')).toBeInTheDocument();
  });

  it('usa marcadores si faltan las rachas o la dirección', () => {
    renderReading(5, null, null);

    expect(screen.getByText('Rachas —')).toBeInTheDocument();
    expect(screen.getByText('Dirección —')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Dirección del viento no disponible' })).toBeInTheDocument();
  });

  it.each([
    [10, 'low', false],
    [25, 'moderate', false],
    [45, 'high', true],
    [70, 'very-high', true],
    [95, 'extreme', true],
  ] as const)('con %d km/h marca %s y alerta=%s', (speed, severity, isAlert) => {
    renderReading(speed);

    const wind = screen.getByRole('region', { name: 'Viento' });
    expect(wind).toHaveAttribute('data-severity', severity);
    expect(wind.hasAttribute('data-alert')).toBe(isAlert);
    expect(screen.getByRole('img')).toHaveAttribute('data-severity', severity);
    expect(screen.getByText(String(speed)).closest('p')).toHaveAttribute('data-severity', severity);
  });

  it('el nivel del bloque es el peor entre la velocidad y las rachas', () => {
    renderReading(15, 70);

    const wind = screen.getByRole('region', { name: 'Viento' });
    expect(wind).toHaveAttribute('data-severity', 'very-high');
    expect(wind).toHaveAttribute('data-alert');
    expect(screen.getByRole('img')).toHaveAttribute('data-severity', 'very-high');
    expect(screen.getByText('15').closest('p')).toHaveAttribute('data-severity', 'low');
    expect(screen.getByText('Rachas 70 km/h')).toHaveAttribute('data-severity', 'very-high');
  });

  it('solo colorea las rachas cuando alcanzan el nivel de alerta', () => {
    renderReading(15, 30);

    expect(screen.getByRole('region', { name: 'Viento' })).toHaveAttribute('data-severity', 'moderate');
    expect(screen.getByText('Rachas 30 km/h')).not.toHaveAttribute('data-severity');
  });

  it('anuncia el nivel en texto para no depender del color', () => {
    renderReading(45);

    expect(screen.getByText('Nivel de viento alto')).toBeInTheDocument();
  });
});
