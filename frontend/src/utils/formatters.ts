export const formatRequestId = (id: string): string => {
  // Take the first 8 characters of the ID and format it as REQ-XXXXX
  return `REQ-${id.slice(0, 5).toUpperCase()}`;
};

export const formatTimeAgo = (date: Date): string => {
  const now = new Date();
  const submissionDate = new Date(date);
  const diffInSeconds = Math.floor((now.getTime() - submissionDate.getTime()) / 1000);
  
  if (diffInSeconds < 60) {
    return 'just now';
  } else if (diffInSeconds < 3600) {
    const minutes = Math.floor(diffInSeconds / 60);
    return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'} ago`;
  } else if (diffInSeconds < 86400) {
    const hours = Math.floor(diffInSeconds / 3600);
    return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
  } else {
    const days = Math.floor(diffInSeconds / 86400);
    return `${days} ${days === 1 ? 'day' : 'days'} ago`;
  }
}; 