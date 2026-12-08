export const calendarViewValues = ["day", "week", "month", "year", "agenda"] as const;
export type CalendarView = (typeof calendarViewValues)[number];

export const calendarEventTypeValues = ["PESSOAL", "PROFISSIONAL", "OUTRO"] as const;
export type CalendarEventType = (typeof calendarEventTypeValues)[number];

export const recurrenceFrequencyValues = ["DAILY", "WEEKLY", "MONTHLY", "YEARLY"] as const;
export type RecurrenceFrequency = (typeof recurrenceFrequencyValues)[number];
export type RecurrenceMode = "NONE" | RecurrenceFrequency | "CUSTOM";
export type RecurrenceScope = "THIS" | "FOLLOWING" | "ALL";

export type CalendarRecurrence = {
  freq: RecurrenceFrequency;
  interval: number;
  /** 0 = domingo, 1 = segunda, ..., 6 = sábado. Usado em recorrências semanais. */
  weekdays?: number[];
  /** Data final inclusiva (YYYY-MM-DD) ou timestamp ISO. */
  until?: string;
  /** Quantidade total de ocorrências incluindo a primeira. */
  count?: number;
};

export type CalendarReminder = {
  minutesBefore: number;
};

export type CalendarParticipant = {
  name?: string;
  email: string;
};

export type CalendarEvent = {
  id: string;
  eventId: string;
  instanceId: string;
  title: string;
  description: string | null;
  location: string | null;
  startAt: string;
  endAt: string;
  allDay: boolean;
  timeZone: string;
  type: CalendarEventType;
  categoryId: string | null;
  projectId: string | null;
  calendarId: string | null;
  color: string | null;
  recurrence: CalendarRecurrence | null;
  reminders: CalendarReminder[];
  participants: CalendarParticipant[];
  originalStartAt: string;
  originalEndAt: string;
  isRecurring: boolean;
  isException: boolean;
  recurrenceOverrideOf: string | null;
  recurrenceOriginalStartAt: string | null;
  relatedTaskId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CalendarEventInput = {
  title: string;
  description?: string | null;
  location?: string | null;
  startAt: string;
  endAt?: string | null;
  allDay?: boolean;
  timeZone?: string;
  type?: CalendarEventType;
  categoryId?: string | null;
  projectId?: string | null;
  calendarId?: string | null;
  color?: string | null;
  recurrence?: CalendarRecurrence | null;
  reminders?: CalendarReminder[];
  participants?: CalendarParticipant[];
  relatedTaskId?: string | null;
};

export type CalendarCalendar = {
  id: string;
  name: string;
  color: string;
  visible: boolean;
  createdAt: string;
  updatedAt: string;
};

export type CalendarSettings = {
  language: "pt-BR" | "en";
  timeZone: string;
  dateFormat: "DD/MM/YYYY" | "YYYY-MM-DD" | "MM/DD/YYYY";
  timeFormat: "24" | "12";
  weekStartsOn: "sunday" | "monday" | "saturday";
  defaultEventDuration: number;
  defaultReminders: number[];
  density: "comfortable" | "compact";
  defaultView: CalendarView;
  showWeekends: boolean;
  showTasks: boolean;
  slotMinutes: number;
};

export type CalendarTaskItem = {
  id: string;
  title: string;
  dueDate: string;
  dueTime: string | null;
  projectName: string | null;
  status: string;
  href: string;
};
