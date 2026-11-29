import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { buildGameItem, buildGameResult } from '../../test/newsFixtures';
import type { GameResult } from '../../types/news';
import { GameResultHero } from './GameResultHero';

function renderHero(game: GameResult = buildGameResult()) {
  const item = { ...buildGameItem(), game };
  return render(<GameResultHero item={item} />);
}

describe('GameResultHero', () => {
  it('muestra el marcador y el logo de cada equipo, con el título para lectores de pantalla', () => {
    renderHero();

    const away = screen.getByRole('region', { name: 'Magic' });
    const home = screen.getByRole('region', { name: 'Wizards' });
    expect(within(away).getByText('116')).toBeInTheDocument();
    expect(within(home).getByText('91')).toBeInTheDocument();
    expect(within(away).getByRole('img', { name: 'Magic' })).toHaveAttribute('src', expect.stringContaining('orl.png'));
    expect(screen.getByRole('heading', { name: 'Magic 116 – 91 Wizards' })).toBeInTheDocument();
  });

  it('marca al ganador para atenuar el marcador del perdedor', () => {
    renderHero();

    expect(screen.getByRole('region', { name: 'Magic' })).toHaveAttribute('data-winner', 'true');
    expect(screen.getByRole('region', { name: 'Wizards' })).toHaveAttribute('data-winner', 'false');
  });

  it('muestra rebotes, asistencias y porcentajes de tiro de cada equipo', () => {
    renderHero();

    const away = within(screen.getByRole('region', { name: 'Magic' }));
    expect(away.getByText('REB').nextElementSibling).toHaveTextContent('52');
    expect(away.getByText('AST').nextElementSibling).toHaveTextContent('34');
    expect(away.getByText('TC').nextElementSibling).toHaveTextContent('51%');
    expect(away.getByText('3P').nextElementSibling).toHaveTextContent('47%');
  });

  it('resalta en cada estadística el mejor valor de los dos equipos y no resalta los empates', () => {
    renderHero();

    const valueOf = (team: string, label: string) =>
      within(screen.getByRole('region', { name: team })).getByText(label).closest('div');

    expect(valueOf('Magic', 'REB')).toHaveAttribute('data-best', 'true');
    expect(valueOf('Wizards', 'REB')).not.toHaveAttribute('data-best');
    // Ambos equipos tienen 34 asistencias.
    expect(valueOf('Magic', 'AST')).not.toHaveAttribute('data-best');
    expect(valueOf('Wizards', 'AST')).not.toHaveAttribute('data-best');
  });

  it('marca con un guion las estadísticas que faltan', () => {
    const game = buildGameResult();
    game.teams[0].stats.fieldGoalPct = null;
    renderHero(game);

    expect(within(screen.getByRole('region', { name: 'Magic' })).getByText('TC').nextElementSibling).toHaveTextContent('–');
  });

  it('muestra al líder de cada equipo con su foto, dorsal, posición y estadísticas', () => {
    renderHero();

    const leader = within(screen.getByRole('region', { name: 'Líder de Magic' }));
    expect(leader.getByText('Franz Wagner')).toBeInTheDocument();
    expect(leader.getByText('F · #22')).toBeInTheDocument();
    expect(leader.getByText('PTS').nextElementSibling).toHaveTextContent('23');
    expect(leader.getByText('AST').nextElementSibling).toHaveTextContent('6');
    expect(leader.queryByText('REB')).not.toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Líder de Wizards' })).getByText('Trae Young')).toBeInTheDocument();
  });

  it('la primera estadística del líder es la principal y se admiten tres', () => {
    const game = buildGameResult();
    game.teams[1].leader!.stats = [
      { label: 'PTS', value: 19 },
      { label: 'REB', value: 12 },
      { label: 'STL', value: 3 },
    ];
    renderHero(game);

    const leader = within(screen.getByRole('region', { name: 'Líder de Wizards' }));
    expect(leader.getByText('PTS').closest('div')).toHaveAttribute('data-primary', 'true');
    expect(leader.getByText('REB').closest('div')).not.toHaveAttribute('data-primary');
    expect(leader.getByText('STL').nextElementSibling).toHaveTextContent('3');
  });

  it('distingue como mejor del partido solo al líder con mayor valoración', () => {
    renderHero();

    expect(within(screen.getByRole('region', { name: 'Líder de Magic' })).getByText('★ MVP')).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Líder de Wizards' })).queryByText('★ MVP')).not.toBeInTheDocument();
  });

  it('con valoraciones iguales no marca a ninguno', () => {
    const game = buildGameResult();
    game.teams[1].leader!.rating = game.teams[0].leader!.rating;
    renderHero(game);

    expect(screen.queryByText('★ MVP')).not.toBeInTheDocument();
  });

  it('si la foto del líder no carga muestra su dorsal', () => {
    const { container } = renderHero();

    fireEvent.error(container.querySelector('img[alt=""]')!);

    const leader = within(screen.getByRole('region', { name: 'Líder de Magic' }));
    expect(leader.getByText('#22')).toBeInTheDocument();
  });

  it('sin logo muestra la abreviatura del equipo y sin líder deja el cuadrante vacío', () => {
    const game = buildGameResult();
    game.teams[0].logo = null;
    game.teams[1].leader = null;
    renderHero(game);

    expect(within(screen.getByRole('region', { name: 'Magic' })).getByText('ORL')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Líder de Wizards' })).not.toBeInTheDocument();
  });

  it('indica el estado del partido y las prórrogas', () => {
    const { unmount } = renderHero();
    expect(screen.getByText('Final')).toBeInTheDocument();
    unmount();

    renderHero(buildGameResult({ overtimes: 1 }));
    expect(screen.getByText('Final · Prórroga')).toBeInTheDocument();
  });

  it('firma el pie con ESPN y no usa foto de fondo', () => {
    const { container } = renderHero();

    expect(screen.getByText('ESPN')).toBeInTheDocument();
    expect(container.querySelector('[data-hero-image]')).toBeNull();
    expect(screen.getByRole('region', { name: 'Noticia destacada' })).toHaveAttribute('data-variant', 'game');
  });

  it('tiñe cada mitad del fondo con el color de su equipo', () => {
    const { container } = renderHero();

    const backdrop = container.querySelector<HTMLElement>('[aria-hidden="true"]');
    expect(backdrop?.style.getPropertyValue('--away-color')).toBe('#0150b5');
    expect(backdrop?.style.getPropertyValue('--home-color')).toBe('#e31837');
  });
});
