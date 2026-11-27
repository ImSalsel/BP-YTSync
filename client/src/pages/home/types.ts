/** What to do after the user signs in from the lobby. */
export type PendingAction = { type: 'create' } | { type: 'join'; roomId: string } | null;
