import { useId } from 'react';

import { HeroPanel } from '../../components/HeroPanel';
import utilities from '../../styles/utilities.module.css';
import { GAME_RESULTS_SOURCE, type NbaStandings, type NewsItem, type StandingsTeam } from '../../types/news';
import { FallbackImage } from './FallbackImage';
import styles from './StandingsHero.module.css';

/** Los seis primeros de cada conferencia van directos a los playoffs; del 7.º al 10.º juegan el play-in. */
const PLAYOFF_SEEDS = 6;

/** Significado de las marcas de clasificación de ESPN, de la más a la menos importante. */
const MARK_MEANINGS: readonly (readonly [mark: string, meaning: string])[] = [
  ['*', 'mejor balance'],
  ['z', 'conferencia'],
  ['y', 'división'],
  ['x', 'playoffs'],
  ['xp', 'playoffs vía play-in'],
  ['pb', 'play-in'],
  ['e', 'eliminado'],
];

const formatGamesBehind = (value: string | null): string => (value === null || value === '-' ? '–' : value);

function trendOf(streak: string | null): 'win' | 'loss' | undefined {
  if (streak?.startsWith('W')) return 'win';
  if (streak?.startsWith('L')) return 'loss';
  return undefined;
}

function TeamRow({ team }: { team: StandingsTeam }) {
  const playIn = team.seed > PLAYOFF_SEEDS;
  return (
    <tr
      className={styles.row}
      data-zone={playIn ? 'play-in' : 'playoffs'}
      data-boundary={team.seed === PLAYOFF_SEEDS + 1 ? 'true' : undefined}
    >
      <td className={styles.seed}>{team.seed}</td>
      <td className={styles.logoCell}>
        <FallbackImage
          src={team.logo}
          alt=""
          className={styles.logo}
          fallback={<span className={styles.logoFallback} aria-hidden="true" />}
        />
      </td>
      <th scope="row" className={styles.team}>
        <span className={styles.teamName}>{team.name}</span>
        {team.clincher && <sup className={styles.mark}>{team.clincher}</sup>}
      </th>
      <td className={styles.record}>
        {team.wins}-{team.losses}
      </td>
      <td className={styles.behind}>{formatGamesBehind(team.gamesBehind)}</td>
      <td className={styles.streak} data-trend={trendOf(team.streak)}>
        {team.streak ?? '–'}
      </td>
    </tr>
  );
}

function ConferenceTable({ name, side, teams }: { name: string; side: 'east' | 'west'; teams: StandingsTeam[] }) {
  const titleId = useId();
  return (
    <div className={styles.conferenceBlock} data-side={side}>
      <p id={titleId} className={styles.conference}>
        {name}
      </p>
      <table className={styles.table} aria-labelledby={titleId}>
        <thead className={styles.head}>
          <tr>
            <th scope="col" className={styles.seed}>
              #
            </th>
            <th scope="col" className={utilities.srOnly}>
              Logo
            </th>
            <th scope="col" className={styles.team}>
              Equipo
            </th>
            <th scope="col" className={styles.record}>
              V-D
            </th>
            <th scope="col" className={styles.behind}>
              DIF
            </th>
            <th scope="col" className={styles.streak}>
              Racha
            </th>
          </tr>
        </thead>
        <tbody>
          {teams.map((team) => (
            <TeamRow key={team.abbreviation} team={team} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Solo se explican las marcas que aparecen en pantalla. */
function legendMarks({ east, west }: NbaStandings): string {
  const present = new Set([...east, ...west].flatMap(({ clincher }) => (clincher ? [clincher] : [])));
  return MARK_MEANINGS.filter(([mark]) => present.has(mark))
    .map(([mark, meaning]) => `${mark} ${meaning}`)
    .join(' · ');
}

interface StandingsHeroProps {
  item: NewsItem & { standings: NbaStandings };
}

/** Clasificación de la NBA: Este y Oeste enfrentados sobre un fondo azul y rojo, con el play-in marcado. */
export function StandingsHero({ item }: StandingsHeroProps) {
  const { standings } = item;
  const marks = legendMarks(standings);

  return (
    <HeroPanel
      label="Noticia destacada"
      variant="game"
      backdrop={<div className={styles.backdrop} aria-hidden="true" />}
      caption={GAME_RESULTS_SOURCE}
      spread
    >
      <article className={styles.standings}>
        <h2 className={utilities.srOnly}>{item.title}</h2>
        <div className={styles.tables}>
          <ConferenceTable name="Este" side="east" teams={standings.east} />
          <ConferenceTable name="Oeste" side="west" teams={standings.west} />
        </div>
        <p className={styles.legend}>
          <span className={styles.legendZone}>1-{PLAYOFF_SEEDS} playoffs</span>
          <span className={`${styles.legendZone} ${styles.legendPlayIn}`}>{PLAYOFF_SEEDS + 1}-10 play-in</span>
          {marks && <span>{marks}</span>}
        </p>
      </article>
    </HeroPanel>
  );
}
