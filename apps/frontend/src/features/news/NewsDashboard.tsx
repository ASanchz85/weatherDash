import { DashboardLayout } from '../../components/DashboardLayout';
import { NEWS_FEEDS } from '../../types/news';
import { RotatingView } from '../rotation/RotatingView';
import type { ActiveNews } from '../rotation/useDashboardCycle';
import type { WeatherState } from '../dashboard/useDashboardData';
import { CommemorationHero } from './CommemorationHero';
import { GameResultHero } from './GameResultHero';
import { NewsHero } from './NewsHero';
import styles from './NewsDashboard.module.css';
import { NewsSidePanel } from './NewsSidePanel';
import { StandingsHero } from './StandingsHero';
import { WeatherSummary } from './WeatherSummary';

interface NewsDashboardProps {
  news: ActiveNews;
  weather: WeatherState;
}

export function NewsDashboard({ news, weather }: NewsDashboardProps) {
  const { rotation, activeIndex } = news;
  const { source } = NEWS_FEEDS[rotation.feed];
  const Hero = rotation.feed === 'commemorations' ? CommemorationHero : NewsHero;
  // Cada noticia es una vista: al cambiar de noticia la foto y el texto se funden juntos.
  const heroViews = rotation.items.map((item) => ({
    id: String(item.id),
    content: item.game ? (
      <GameResultHero item={{ ...item, game: item.game }} />
    ) : item.standings ? (
      <StandingsHero item={{ ...item, standings: item.standings }} />
    ) : (
      <Hero item={item} source={source} />
    ),
  }));

  return (
    <DashboardLayout>
      <div className={styles.heroSlot}>
        <RotatingView views={heroViews} page={activeIndex} />
      </div>
      <NewsSidePanel rotation={rotation} activeIndex={activeIndex} />
      <WeatherSummary state={weather} />
    </DashboardLayout>
  );
}
