import { fromZonedTime } from 'date-fns-tz';

export function convertLocalToUTC(dateTime: string, timeZone: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/.exec(dateTime);
  if (!match) {
    throw new Error('Invalid datetime format');
  }

  const [, yearText, monthText, dayText, hourText, minuteText, secondText = '0', millisecondText = '0'] = match;
  const [year, month, day, hour, minute, second, millisecond] = [
    yearText,
    monthText,
    dayText,
    hourText,
    minuteText,
    secondText,
    millisecondText.padEnd(3, '0'),
  ].map(Number);
  const localDate = new Date(Date.UTC(year, month - 1, day, hour, minute, second, millisecond));

  if (
    localDate.getUTCFullYear() !== year ||
    localDate.getUTCMonth() !== month - 1 ||
    localDate.getUTCDate() !== day ||
    localDate.getUTCHours() !== hour ||
    localDate.getUTCMinutes() !== minute ||
    localDate.getUTCSeconds() !== second
  ) {
    throw new Error('Invalid datetime format');
  }

  const utcDate = fromZonedTime(dateTime, timeZone);
  if (Number.isNaN(utcDate.getTime())) {
    throw new Error('Invalid datetime or timezone');
  }

  return utcDate;
}
