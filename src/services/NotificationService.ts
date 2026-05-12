// ─── Notification Service Interface ───────────────────────────────────────────
// Phase 5 stub: replace ConsoleNotificationService with SMS/Email implementation
// by injecting a concrete class via dependency injection.

export interface ReminderPayload {
  patientId: string;
  appointmentId: string;
  patientName?: string;
  appointmentTime?: Date;
  clinicName?: string;
}

export interface NotificationService {
  /**
   * Send an appointment reminder to the patient.
   * Currently a no-op stub — will be wired to SMS/email in Phase 5.
   */
  sendReminder(payload: ReminderPayload): Promise<void>;

  /**
   * Send a general notification to a phone/email.
   */
  sendMessage(
    recipient: string,
    subject: string,
    body: string
  ): Promise<void>;
}

// ─── Console (stub) Implementation ───────────────────────────────────────────

export class ConsoleNotificationService implements NotificationService {
  async sendReminder(payload: ReminderPayload): Promise<void> {
    console.log(
      `[NotificationStub] Reminder → patient=${payload.patientId} ` +
        `appointment=${payload.appointmentId} ` +
        `time=${payload.appointmentTime?.toISOString() ?? 'unknown'}`
    );
  }

  async sendMessage(
    recipient: string,
    subject: string,
    body: string
  ): Promise<void> {
    console.log(
      `[NotificationStub] Message → recipient=${recipient} subject="${subject}" body="${body}"`
    );
  }
}

// ─── Singleton ─────────────────────────────────────────────────────────────────

export const notificationService: NotificationService =
  new ConsoleNotificationService();
