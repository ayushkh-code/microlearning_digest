export const FREQUENCY_OPTIONS = [
  "Twice daily",
  "Daily",
  "Specific days",
  "Weekly",
] as const;

export const DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

export const CATEGORIES = [
  "Business news",
  "Tech news",
  "M&A",
  "CEOs",
  "Earnings",
  "Stock markets",
  "Politics",
  "Science",
  "Economics",
  "Personal finance",
  "AI",
] as const;

export const READING_TIME_OPTIONS = ["5 minutes", "10 minutes", "15 minutes"] as const;

export type FrequencyOption = (typeof FREQUENCY_OPTIONS)[number];
export type DayOption = (typeof DAYS)[number];
export type CategoryOption = (typeof CATEGORIES)[number];
export type ReadingTimeOption = (typeof READING_TIME_OPTIONS)[number];

export type SignupPreferences = {
  email: string;
  frequency: FrequencyOption | "";
  specificDays: DayOption[];
  categories: CategoryOption[];
  readingTime: ReadingTimeOption;
  sendImmediately: boolean;
};

export type FormErrors = {
  email?: string;
  frequency?: string;
  specificDays?: string;
  categories?: string;
};
