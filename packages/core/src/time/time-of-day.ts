export const timesOfDay = ["night", "morning", "afternoon", "evening"] as const;

export type TimeOfDay = (typeof timesOfDay)[number];

/** Each part of the day lasts six hours, starting with the night at midnight. */
export const timeOfDay = (now: Date): TimeOfDay =>
  timesOfDay[Math.floor(now.getHours() / 6)]!;
