
import {
  differenceInMinutes,
  differenceInHours,
  differenceInDays,
  differenceInWeeks,
} from "date-fns";

export const formatRelativeTime = (
  date?: string | Date | null
): string => {
  if (!date) return "";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "";
  }

  const now = new Date();

  const minutes = differenceInMinutes(now, parsedDate);
  const hours = differenceInHours(now, parsedDate);
  const days = differenceInDays(now, parsedDate);
  const weeks = differenceInWeeks(now, parsedDate);

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m`;
  if (hours < 24) return `${hours}h`;
  if (days < 7) return `${days}d`;
  if (weeks < 4) return `${weeks}w`;

  return parsedDate.toLocaleDateString("en-CA", {
    month: "short",
    day: "numeric",
  });
};
