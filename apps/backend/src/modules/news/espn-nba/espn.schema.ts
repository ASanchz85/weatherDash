import { z } from 'zod';

const athleteSchema = z.object({
  displayName: z.string().min(1),
  headshot: z.string().optional(),
  jersey: z.string().optional(),
  position: z.object({ abbreviation: z.string().optional() }).optional(),
});

const leaderCategorySchema = z.object({
  name: z.string(),
  leaders: z
    .array(z.object({ displayValue: z.string(), value: z.number(), athlete: athleteSchema }))
    .default([]),
});

const competitorSchema = z.object({
  homeAway: z.enum(['home', 'away']),
  winner: z.boolean().optional(),
  score: z.string(),
  team: z.object({
    abbreviation: z.string().min(1),
    shortDisplayName: z.string().min(1),
    color: z.string().optional(),
    alternateColor: z.string().optional(),
    logo: z.string().optional(),
    logoDark: z.string().optional(),
  }),
  statistics: z.array(z.object({ name: z.string(), displayValue: z.string() })).default([]),
  leaders: z.array(leaderCategorySchema).default([]),
  linescores: z.array(z.unknown()).default([]),
});

export const eventSchema = z.object({
  id: z.string().min(1),
  date: z.string(),
  status: z.object({ type: z.object({ state: z.string(), completed: z.boolean() }) }),
  links: z.array(z.object({ rel: z.array(z.string()), href: z.string() })).default([]),
  competitions: z
    .array(
      z.object({
        competitors: z.array(competitorSchema).length(2),
        format: z.object({ regulation: z.object({ periods: z.number() }) }).optional(),
      }),
    )
    .min(1),
});

/** Cada evento se valida aparte para que uno con formato inesperado no descarte el resto. */
export const scoreboardSchema = z.object({ events: z.array(z.unknown()).default([]) });

export type ScoreboardEvent = z.infer<typeof eventSchema>;
export type ScoreboardAthlete = z.infer<typeof athleteSchema>;
export type ScoreboardCompetitor = ScoreboardEvent['competitions'][number]['competitors'][number];
