/**
 * Format a number as Sri Lankan Rupees (LKR) with thousand separators.
 * @param amount The number to format.
 * @param currencySymbol The currency symbol (default: 'Rs.').
 * @param locale The locale code (default: 'en-US').
 */
export const formatCurrency = (
  amount: number | string,
  currencySymbol: string = 'Rs.',
  locale: string = 'en-US'
) => {
  const numericAmount =
    typeof amount === 'string' ? Number(amount.replace(/,/g, '')) || 0 : Number(amount) || 0;
  const formattedAmount = new Intl.NumberFormat(locale, {
    style: 'decimal',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(numericAmount);

  return `${currencySymbol} ${formattedAmount}`;
};

/**
 * Format a date string into a more readable format.
 * @param dateStr The date string to format.
 */
export const formatDate = (dateStr: string) => {
  const options: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  };
  return new Date(dateStr).toLocaleDateString(undefined, options);
};

/**
 * Converts a given date to an ISO 8601 string format.
 * If no date is provided, returns the current date and time in ISO 8601 format.
 * @param date - The date to format, either as a string or a Date object. Optional.
 * @returns The formatted date string in ISO 8601 format.
 */
export const formatDateToISOString = (date?: string | Date): string => {
  return date ? new Date(date).toISOString() : new Date().toISOString();
};

/**
 * Get the time difference in a human-readable format.
 * @param timestamp - The timestamp to compare against the current time.
 * @returns A string representing the time difference (e.g., "2h ago", "3d ago").
 */
export const getTimeAgo = (timestamp: string) => {
  const now = new Date();
  const visitTime = new Date(timestamp);
  const diffInHours = Math.floor(
    (now.getTime() - visitTime.getTime()) / (1000 * 60 * 60)
  );

  if (diffInHours < 1) return 'Just now';
  if (diffInHours < 24) return `${diffInHours}h ago`;
  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays < 7) return `${diffInDays}d ago`;
  const diffInWeeks = Math.floor(diffInDays / 7);
  return `${diffInWeeks}w ago`;
};

/**
 * Validate an email address.
 * @param email The email address to validate.
 */
export const validateEmail = (email: string) => {
  const re = /\S+@\S+\.\S+/;
  return re.test(email);
};

/**
 * Capitalize the first letter of a string.
 * @param str The string to capitalize.
 */
export const capitalizeFirstLetter = (str: string) => {
  return str.charAt(0).toUpperCase() + str.slice(1);
};

// utils?slugify.ts// common.ts
export const slugify = (text: string): string => {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-') // Replace non-alphanumeric characters with hyphens
    .replace(/^-+|-+$/g, ''); // Remove leading and trailing hyphens
};

/**
 * Strip HTML tags and collapse whitespace for lightweight previews.
 * This keeps admin lists and cards readable when rich text is stored in a field.
 */
export const stripHtmlTags = (html: string): string => {
  if (!html) return '';

  return html
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
};
