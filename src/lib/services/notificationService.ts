export interface DemoNotification {
  id: string;
  message: string;
  createdAt: string;
}

const log: DemoNotification[] = [];

// MockNotificationService — in the demo scope this just keeps an in-memory
// log so the tracker can show "what happened" without wiring real SMS/email.
export const MockNotificationService = {
  send(message: string): DemoNotification {
    const note: DemoNotification = {
      id: `note-${log.length + 1}`,
      message,
      createdAt: new Date().toISOString(),
    };
    log.push(note);
    return note;
  },
  history(): DemoNotification[] {
    return [...log];
  },
};
