export interface SpamSession {
  interval: NodeJS.Timeout;
  target: string;
  count: number;
}

export const spamSessions = new Map<string, SpamSession>();
