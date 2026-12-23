/** Pages of the application, in tab order. */
export const VIEWS = ['kanban', 'list', 'map', 'compare', 'stats', 'letter'] as const
export type View = (typeof VIEWS)[number]
