/**
 * Calculate and format the time elapsed since a given date
 * @param {string|Date} createdAt - Date to compare against current time
 * @returns {string} - Formatted time elapsed (e.g. "Just now", "5 minutes ago", "Yesterday")
 */
export const getTimeElapsed = (createdAt) => {
  if (!createdAt) return "Just now";

  try {
    // For Supabase timestamps, make sure we're getting a valid date
    let createdDate;

    // Handle potential timestamp formats
    if (typeof createdAt === "string") {
      createdDate = new Date(createdAt);
    } else if (typeof createdAt === "object" && createdAt.seconds) {
      // Handle Firestore timestamp format if used
      createdDate = new Date(createdAt.seconds * 1000);
    } else {
      // Try to convert to number timestamp if needed
      createdDate = new Date(Number(createdAt) || createdAt);
    }

    const now = new Date();

    // Check if the date is valid
    if (isNaN(createdDate.getTime())) {
      return "Just now";
    }

    const diffMs = now - createdDate;
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHours = Math.floor(diffMin / 60);
    const diffDays = Math.floor(diffHours / 24);

    // Handle just created or very recent items
    if (diffSec < 60) return "Just now";
    if (diffMin < 60)
      return `${diffMin} ${diffMin === 1 ? "minute" : "minutes"} ago`;
    if (diffHours < 24)
      return `${diffHours} ${diffHours === 1 ? "hour" : "hours"} ago`;
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 30) return `${diffDays} days ago`;

    // Format month/year for older entries
    const months = Math.floor(diffDays / 30);
    if (months < 12)
      return `${months} ${months === 1 ? "month" : "months"} ago`;

    const years = Math.floor(months / 12);
    return `${years} ${years === 1 ? "year" : "years"} ago`;
  } catch (error) {
    console.log("Error parsing date:", error);
    return "Recently added";
  }
};

/**
 * Format a date as a readable string
 * @param {string|Date} date - Date to format
 * @param {boolean} includeTime - Whether to include the time
 * @returns {string} - Formatted date string
 */
export const formatDate = (date, includeTime = false) => {
  if (!date) return "";

  try {
    const dateObj = new Date(date);
    if (isNaN(dateObj.getTime())) return "";

    const options = {
      year: "numeric",
      month: "short",
      day: "numeric",
    };

    if (includeTime) {
      options.hour = "2-digit";
      options.minute = "2-digit";
    }

    return dateObj.toLocaleDateString("en-US", options);
  } catch (error) {
    console.log("Error formatting date:", error);
    return "";
  }
};
