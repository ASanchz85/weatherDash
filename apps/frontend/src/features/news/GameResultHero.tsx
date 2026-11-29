import { useState, type CSSProperties, type ReactNode } from 'react';

import { HeroPanel } from '../../components/HeroPanel';
import utilities from '../../styles/utilities.module.css';
import { GAME_RESULTS_SOURCE, type GameTeam, type GameTeamStats, type NewsItem } from '../../types/news';
import styles from './GameResultHero.module.css';
import { formatCount, formatGameStatus, formatPercent } from './newsFormat';
import { StatColumns, type StatColumn } from './StatColumns';
import { pickTeamColors } from './teamColors';

type Side = 'away' | 'home';

interface TeamMetric {
  label: string;
  read: (stats: GameTeamStats) => number | null;
  format: (value: number | null) => string;
  optional?: boolean;
}

const TEAM_METRICS: readonly TeamMetric[] = [
  { label: 'REB', read: (stats) => stats.rebounds, format: formatCount },
  { label: 'AST', read: (stats) => stats.assists, format: formatCount },
  { label: 'TC', read: (stats) => stats.fieldGoalPct, format: formatPercent },
  { label: '3P', read: (stats) => stats.threePointPct, format: formatPercent, optional: true },
];

/** Compara lo que se ve en pantalla: un 51,2 % y un 51,4 % se muestran igual y no hay mejor. */
const shown = (value: number | null): number | null => (value === null ? null : Math.round(value));

function teamColumns(team: GameTeam, rival: GameTeam): StatColumn[] {
  return TEAM_METRICS.map(({ label, read, format, optional }) => {
    const own = shown(read(team.stats));
    const other = shown(read(rival.stats));
    return {
      label,
      value: format(read(team.stats)),
      best: own !== null && other !== null && own > other,
      ...(optional && { optional }),
    };
  });
}

interface FallbackImageProps {
  src: string | null;
  alt: string;
  className: string | undefined;
  fallback: ReactNode;
}

/** Imagen externa que, si falta o no carga, se sustituye por un texto en lugar de dejar un hueco roto. */
function FallbackImage({ src, alt, className, fallback }: FallbackImageProps) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return <>{fallback}</>;
  return <img className={className} src={src} alt={alt} onError={() => setFailed(true)} />;
}

function TeamPane({ team, rival, side }: { team: GameTeam; rival: GameTeam; side: Side }) {
  return (
    <section className={styles.team} data-side={side} data-winner={team.winner ? 'true' : 'false'} aria-label={team.name}>
      <div className={styles.identity}>
        <FallbackImage
          src={team.logo}
          alt={team.name}
          className={styles.logo}
          fallback={<span className={styles.logoFallback}>{team.abbreviation}</span>}
        />
        <p className={styles.score}>{team.score}</p>
      </div>
      <StatColumns stats={teamColumns(team, rival)} />
    </section>
  );
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function PlayerPane({ team, side, color, mvp }: { team: GameTeam; side: Side; color: string; mvp: boolean }) {
  const { leader } = team;
  if (!leader) return <div className={styles.player} data-side={side} data-empty="true" />;

  const columns: StatColumn[] = leader.stats.map(({ label, value }, index) => ({
    label,
    value: String(value),
    ...(index === 0 && { primary: true }),
  }));
  const meta = [leader.position, leader.jersey && `#${leader.jersey}`].filter(Boolean).join(' · ');

  return (
    <section
      className={styles.player}
      data-side={side}
      aria-label={`Líder de ${team.name}`}
      style={{ '--team-color': color } as CSSProperties}
    >
      <div className={styles.photo}>
        <FallbackImage
          src={leader.headshot}
          alt=""
          className={styles.headshot}
          fallback={<span className={styles.photoFallback}>{leader.jersey ? `#${leader.jersey}` : initials(leader.name)}</span>}
        />
      </div>
      <div className={styles.playerBody}>
        <p className={styles.playerName}>
          <span className={styles.playerNameText}>{leader.name}</span>
          {mvp && <span className={styles.mvp}>★ MVP</span>}
        </p>
        {meta && <p className={styles.playerMeta}>{meta}</p>}
        <StatColumns stats={columns} layout={side === 'away' ? 'start' : 'end'} />
      </div>
    </section>
  );
}

/** Un líder es el mejor del partido si su valoración supera a la del rival; con empate no hay ninguno. */
function bestPlayerSide(away: GameTeam, home: GameTeam): Side | null {
  const awayRating = away.leader?.rating ?? Number.NEGATIVE_INFINITY;
  const homeRating = home.leader?.rating ?? Number.NEGATIVE_INFINITY;
  if (awayRating === homeRating) return null;
  return awayRating > homeRating ? 'away' : 'home';
}

interface GameResultHeroProps {
  item: NewsItem & { game: NonNullable<NewsItem['game']> };
}

/** Resultado de un partido en cuatro cuadrantes: arriba logo, marcador y estadísticas de cada equipo; abajo su líder. */
export function GameResultHero({ item }: GameResultHeroProps) {
  const { teams, overtimes } = item.game;
  const [away, home] = teams;
  const [awayColor, homeColor] = pickTeamColors(away, home);
  const bestSide = bestPlayerSide(away, home);

  const backdrop = (
    <div
      className={styles.backdrop}
      style={{ '--away-color': awayColor, '--home-color': homeColor } as CSSProperties}
      aria-hidden="true"
    />
  );

  return (
    <HeroPanel label="Noticia destacada" variant="game" backdrop={backdrop} caption={GAME_RESULTS_SOURCE} spread>
      <article className={styles.game}>
        <h2 className={utilities.srOnly}>{item.title}</h2>
        <TeamPane team={away} rival={home} side="away" />
        <TeamPane team={home} rival={away} side="home" />
        <PlayerPane team={away} side="away" color={awayColor} mvp={bestSide === 'away'} />
        <PlayerPane team={home} side="home" color={homeColor} mvp={bestSide === 'home'} />
        <div className={styles.spine}>
          <p className={styles.status}>{formatGameStatus(overtimes)}</p>
        </div>
      </article>
    </HeroPanel>
  );
}
