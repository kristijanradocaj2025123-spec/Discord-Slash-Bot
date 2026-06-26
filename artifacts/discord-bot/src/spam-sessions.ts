export interface SpamSession {
  interval: NodeJS.Timeout;
  count: number;
  stopped: boolean;
}

export const spamSessions = new Map<string, SpamSession>();
