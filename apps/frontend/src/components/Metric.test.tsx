import { render, screen, within } from '@testing-library/react';
import { Sun } from 'lucide-react';
import { describe, expect, it } from 'vitest';

import { Metric } from './Metric';

function renderMetric(props: Partial<Parameters<typeof Metric>[0]> = {}) {
  return render(
    <dl>
      <Metric icon={Sun} label="Índice UV" value="3" {...props} />
    </dl>,
  );
}

describe('Metric', () => {
  it('muestra la etiqueta y el valor', () => {
    renderMetric();

    expect(screen.getByText('Índice UV')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
  });

  it('muestra un detalle junto al valor y marca la severidad', () => {
    const { container } = renderMetric({ value: '22', detail: 'Razonable', severity: 'low' });

    expect(within(container).getByText('Razonable')).toBeInTheDocument();
    expect(container.querySelector('[data-severity="low"]')).not.toBeNull();
    expect(container.querySelector('[data-alert]')).toBeNull();
  });

  it('marca la alerta desde el nivel alto', () => {
    const { container } = renderMetric({ severity: 'high' });

    expect(container.querySelector('[data-severity="high"][data-alert]')).not.toBeNull();
  });

  it('anuncia el nivel en texto cuando no hay detalle visible', () => {
    renderMetric({ severity: 'very-high' });

    expect(screen.getByText('Nivel muy alto')).toBeInTheDocument();
  });

  it('no repite el nivel oculto si ya hay un detalle', () => {
    renderMetric({ severity: 'moderate', detail: 'Moderada' });

    expect(screen.queryByText(/^Nivel /)).not.toBeInTheDocument();
  });

  it('no marca ninguna severidad por defecto', () => {
    const { container } = renderMetric();

    expect(container.querySelector('[data-severity]')).toBeNull();
    expect(screen.queryByText(/^Nivel /)).not.toBeInTheDocument();
  });
});
