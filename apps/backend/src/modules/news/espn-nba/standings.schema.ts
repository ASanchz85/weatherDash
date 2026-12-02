import { z } from 'zod';

const statSchema = z.object({
  name: z.string(),
  value: z.number().optional(),
  displayValue: z.string().optional(),
});

export const standingsEntrySchema = z.object({
  team: z.object({
    abbreviation: z.string().min(1),
    shortDisplayName: z.string().min(1),
    logos: z.array(z.object({ href: z.string(), rel: z.array(z.string()).default([]) })).default([]),
  }),
  stats: z.array(statSchema).default([]),
});

/** Conferencia y entradas se validan por separado para que una con formato inesperado no descarte el resto. */
export const standingsConferenceSchema = z.object({
  abbreviation: z.string(),
  standings: z.object({ entries: z.array(z.unknown()).default([]) }),
});

export const standingsSchema = z.object({ children: z.array(z.unknown()).default([]) });

export type StandingsEntry = z.infer<typeof standingsEntrySchema>;
