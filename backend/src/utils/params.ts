import { BadRequestError } from './errors';

/**
 * Parses and validates a positive integer route parameter.
 */
export function parsePositiveIntParam(
  rawValue: string | string[] | undefined,
  resourceName = 'resource'
): number {
  const value = Array.isArray(rawValue) ? rawValue[0] : rawValue;
  const parsed = Number(value);
  if (!value || !Number.isInteger(parsed) || parsed <= 0) {
    throw new BadRequestError(`Invalid ${resourceName} ID`);
  }
  return parsed;
}
