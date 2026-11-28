import { render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { buildWeatherData } from '../../test/weatherFixtures';
import { WeatherSummary } from './WeatherSummary';

describe('WeatherSummary', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-23T12:00:00+01:00'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('muestra el viento con la misma lectura que la card lateral', () => {
    render(<WeatherSummary state={{ status: 'ready', data: buildWeatherData(), refreshFailed: false }} />);

    const wind = screen.getByRole('region', { name: 'Viento' });
    expect(within(wind).getByRole('img', { name: 'Viento del E (90°)' })).toBeInTheDocument();
    expect(within(wind).getByText('13')).toBeInTheDocument();
    expect(within(wind).getByText('Dirección E')).toBeInTheDocument();
    expect(within(wind).getByText('Rachas 24 km/h')).toBeInTheDocument();
    expect(wind).toHaveAttribute('data-severity', 'moderate');
  });

  it('marca la alerta del viento en la franja inferior', () => {
    const base = buildWeatherData();
    render(
      <WeatherSummary
        state={{
          status: 'ready',
          data: { ...base, current: { ...base.current, windSpeed: 45, windGusts: 70 } },
          refreshFailed: false,
        }}
      />,
    );

    const wind = screen.getByRole('region', { name: 'Viento' });
    expect(wind).toHaveAttribute('data-severity', 'very-high');
    expect(wind).toHaveAttribute('data-alert');
  });

  it('no muestra el viento mientras carga', () => {
    render(<WeatherSummary state={{ status: 'loading' }} />);

    expect(screen.queryByRole('region', { name: 'Viento' })).not.toBeInTheDocument();
    expect(screen.getByText('Cargando meteorología…')).toBeInTheDocument();
  });
});
