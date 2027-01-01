const STOP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'for', 'with', 'from', 'this', 'that', 'how', 'what', 'why', 'who',
  'when', 'where', 'your', 'you', 'are', 'was', 'were', 'has', 'have', 'had', 'its', 'into', 'about',
  'than', 'then', 'them', 'they', 'their', 'there', 'here', 'not', 'but', 'all', 'any', 'can', 'will',
  'may', 'more', 'most', 'new', 'best', 'top', 'latest', 'official', 'full', 'video', 'videos', 'episode',
  'hindi', 'english', 'explained', 'tutorial', 'review', 'ka', 'ki', 'ke', 'hai', 'hain', 'ho', 'kaise',
  'kya', 'kyu', 'kyon', 'aur', 'se', 'mein', 'me', 'par', 'ko', 'ek', 'ye', 'yah', 'woh', 'vo', 'bhi',
  'liye', 'wala', 'wali', 'wale', 'kar', 'karo', 'का', 'की', 'के', 'है', 'हैं', 'और', 'से', 'में', 'पर',
  'को', 'एक', 'यह', 'वह', 'वो', 'क्या', 'क्यों', 'कैसे', 'लिए', 'वाला', 'वाली', 'वाले'
]);

function words(value) {
  return [...String(value || '').toLocaleLowerCase().matchAll(/[\p{L}\p{M}\p{N}]{2,}/gu)]
    .map(match => match[0])
    .filter(word => !STOP_WORDS.has(word) && !/^\d+$/.test(word));
}

export function buildPersonalizedQuery(likedVideos = [], history = []) {
  const scores = new Map();
  const addVideos = (videos, baseWeight) => {
    videos.slice(0, 40).forEach((video, index) => {
      const weight = baseWeight / (1 + index * 0.025);
      for (const word of new Set(words(video.title))) {
        scores.set(word, (scores.get(word) || 0) + weight);
      }
      for (const word of new Set(words(video.channel))) {
        scores.set(word, (scores.get(word) || 0) + weight * 0.6);
      }
    });
  };

  addVideos(likedVideos, 3);
  addVideos(history, 1);

  return [...scores]
    .sort(([firstWord, firstScore], [secondWord, secondScore]) =>
      secondScore - firstScore || firstWord.localeCompare(secondWord)
    )
    .slice(0, 3)
    .map(([word]) => word)
    .join(' ');
}
