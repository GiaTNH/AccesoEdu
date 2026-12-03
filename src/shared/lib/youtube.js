export function extractYouTubeId(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  const patterns = [
    /(?:youtube\.com\/watch\?[^#]*v=)([A-Za-z0-9_-]{11})/,
    /(?:youtu\.be\/)([A-Za-z0-9_-]{11})/,
    /(?:youtube\.com\/embed\/)([A-Za-z0-9_-]{11})/,
    /(?:youtube\.com\/shorts\/)([A-Za-z0-9_-]{11})/,
  ];
  for (const pattern of patterns) {
    const match = trimmed.match(pattern);
    if (match) return match[1];
  }
  return null;
}

export function youtubeEmbedUrl(value) {
  const id = extractYouTubeId(value);
  return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
}
