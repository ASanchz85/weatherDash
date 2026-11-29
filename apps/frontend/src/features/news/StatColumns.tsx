import styles from './StatColumns.module.css';

export interface StatColumn {
  label: string;
  value: string;
  /** Mejor valor entre los dos equipos: se resalta en naranja. */
  best?: boolean;
  /** Estadística principal: va más grande que las demás. */
  primary?: boolean;
  /** Solo se muestra cuando el contenedor es ancho. */
  optional?: boolean;
}

interface StatColumnsProps {
  stats: readonly StatColumn[];
  /** `fill` reparte las columnas a lo ancho; `start` y `end` las agrupan junto a ese borde. */
  layout?: 'fill' | 'start' | 'end';
}

/** Estadísticas en columnas: el valor grande y, debajo, su etiqueta. */
export function StatColumns({ stats, layout = 'fill' }: StatColumnsProps) {
  return (
    <dl className={styles.stats} data-layout={layout}>
      {stats.map(({ label, value, best, primary, optional }) => (
        <div
          key={label}
          className={styles.stat}
          data-best={best ? 'true' : undefined}
          data-primary={primary ? 'true' : undefined}
          data-optional={optional ? 'true' : undefined}
        >
          <dt className={styles.label}>{label}</dt>
          <dd className={styles.value}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
