import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { buildGameItem, buildNewsItems, buildStandingsItem } from '../../test/newsFixtures';
import type { NewsRotation } from '../../types/news';
import { NewsDashboard } from './NewsDashboard';

function renderDashboard(rotation: NewsRotation, activeIndex = 0) {
  return render(<NewsDashboard news={{ rotation, activeIndex }} weather={{ status: 'loading' }} />);
}

describe('NewsDashboard', () => {
  const [article] = buildNewsItems(1);

  it('un artículo se muestra con el hero de noticias y la firma del proveedor del feed', () => {
    renderDashboard({ feed: 'nba', size: 5, items: [article!] });

    expect(screen.getByRole('heading', { name: 'Titular 1' })).toBeInTheDocument();
    expect(screen.getByText('NBAManiacs')).toBeInTheDocument();
  });

  it('el resultado de un partido se muestra con su propio hero firmado por ESPN', () => {
    renderDashboard({ feed: 'nba', size: 5, items: [buildGameItem()] });

    expect(screen.getByRole('region', { name: 'Magic' })).toBeInTheDocument();
    expect(screen.getByText('ESPN')).toBeInTheDocument();
    expect(screen.queryByText('NBAManiacs')).not.toBeInTheDocument();
  });

  it('la clasificación se muestra con su propio hero y aparece como un titular más en la lista lateral', () => {
    renderDashboard({ feed: 'nba', size: 5, items: [buildGameItem(), buildStandingsItem()] }, 1);

    expect(screen.getByRole('table', { name: 'Este' })).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Oeste' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Magic' })).not.toBeInTheDocument();
    const items = screen.getAllByRole('listitem');
    expect(items.map((item) => item.textContent)).toEqual(['Magic 116 – 91 Wizards', 'Clasificación NBA']);
    expect(items[1]).toHaveAttribute('aria-current', 'true');
  });

  it('la lista lateral mezcla partidos y noticias y resalta el elemento activo', () => {
    renderDashboard({ feed: 'nba', size: 5, items: [buildGameItem(), article!] }, 1);

    const items = screen.getAllByRole('listitem');
    expect(items.map((item) => item.textContent)).toEqual(['Magic 116 – 91 Wizards', 'Titular 1']);
    expect(items[1]).toHaveAttribute('aria-current', 'true');
  });
});
