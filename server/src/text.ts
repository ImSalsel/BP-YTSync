import { AppError } from './types.js';

/** Removes control/format characters and collapses whitespace. */
export const cleanText = (value: string): string =>
  value
    .normalize('NFC')
    .replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cn}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Validates a short user supplied label (room name, nickname, …). */
export const requireLabel = (value: unknown, what: string, min: number, max: number): string => {
  if (typeof value !== 'string') {
    throw new AppError('INVALID', `${what} is required.`);
  }
  const cleaned = cleanText(value);
  const length = [...cleaned].length;
  if (length < min || length > max) {
    throw new AppError('INVALID', `${what} must be ${min}–${max} characters long.`);
  }
  return cleaned;
};

/** "Hudba na Pátek!" → "hudba-na-patek" */
export const slugify = (value: string): string => {
  const slug = value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '');
  return slug || 'room';
};
