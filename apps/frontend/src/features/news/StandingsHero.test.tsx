import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { buildStandings, buildStandingsItem } from '../../test/newsFixtures';
import type { NbaStandings } from '../../types/news';
import { StandingsHero } from './StandingsHero';

function renderHero(standings: NbaStandings = buildStandings()) {
  const item = { ...buildStandingsItem(), standings };
  return render(<StandingsHero item={item} />);
}

describe('StandingsHero', () => {
  it('muestra una tabla por conferencia con el título para lectores de pantalla', () => {
    renderHero();

    expect(screen.getByRole('heading', { name: 'Clasificación NBA' })).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Este' })).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Oeste' })).toBeInTheDocument();
    expect(screen.getByText('ESPN')).toBeInTheDocument();
  });

  it('lista los diez equipos de cada conferencia en orden con su récord, diferencia y racha', () => {
    renderHero();

    const east = screen.getByRole('table', { name: 'Este' });
    const rows = within(east).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(10);

    const first = within(rows[0]!);
    expect(first.getByRole('rowheader')).toHaveTextContent('Pistons');
    expect(first.getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['1', '', '19-3', '–', 'W2']);

    const second = within(rows[1]!);
    expect(second.getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['2', '', '18-4', '1', 'L1']);
  });

  it('colorea la racha según sea de victorias o de derrotas', () => {
    renderHero();

    const rows = within(screen.getByRole('table', { name: 'Este' })).getAllByRole('row').slice(1);
    expect(within(rows[0]!).getByText('W2')).toHaveAttribute('data-trend', 'win');
    expect(within(rows[1]!).getByText('L1')).toHaveAttribute('data-trend', 'loss');
  });

  it('separa los seis primeros (playoffs) de los cuatro del play-in', () => {
    renderHero();

    const rows = within(screen.getByRole('table', { name: 'Oeste' })).getAllByRole('row').slice(1);
    expect(rows.slice(0, 6).every((row) => row.dataset.zone === 'playoffs')).toBe(true);
    expect(rows.slice(6).every((row) => row.dataset.zone === 'play-in')).toBe(true);
    expect(rows.filter((row) => row.dataset.boundary === 'true')).toEqual([rows[6]]);
  });

  it('muestra la marca de clasificación junto al equipo y explica solo las marcas presentes', () => {
    renderHero();

    const pistons = within(screen.getByRole('table', { name: 'Este' })).getByRole('rowheader', { name: /Pistons/ });
    expect(within(pistons).getByText('z')).toBeInTheDocument();
    expect(screen.getByText('z conferencia · pb play-in')).toBeInTheDocument();
    expect(screen.getByText('1-6 playoffs')).toBeInTheDocument();
    expect(screen.getByText('7-10 play-in')).toBeInTheDocument();
  });

  it('sin marcas no añade explicación de marcas', () => {
    const standings = buildStandings();
    [...standings.east, ...standings.west].forEach((team) => (team.clincher = null));
    renderHero(standings);

    expect(screen.queryByText(/conferencia ·/)).not.toBeInTheDocument();
  });

  it('muestra el logo de cada equipo y lo omite si no carga', () => {
    const { container } = renderHero();

    const logos = container.querySelectorAll('img');
    expect(logos).toHaveLength(20);
    expect(logos[0]).toHaveAttribute('src', expect.stringContaining('pis.png'));

    fireEvent.error(logos[0]!);
    expect(container.querySelectorAll('img')).toHaveLength(19);
  });

  it('muestra un guion cuando faltan la diferencia o la racha', () => {
    const standings = buildStandings();
    standings.east[2]!.gamesBehind = null;
    standings.east[2]!.streak = null;
    renderHero(standings);

    const row = within(screen.getByRole('table', { name: 'Este' })).getAllByRole('row')[3]!;
    expect(within(row).getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['3', '', '17-5', '–', '–']);
  });
});
