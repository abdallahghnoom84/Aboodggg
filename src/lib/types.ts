export interface SessionEntry {
  id: string;
  /** ISO date-time when the session finished */
  endedAt: string;
  /** minutes of focus */
  duration: number;
  subject: string;
}

export interface QuickNote {
  id: string;
  text: string;
  done: boolean;
  createdAt: string;
}
