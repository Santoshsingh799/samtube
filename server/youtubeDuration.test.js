const assert = require('node:assert/strict');
const test = require('node:test');

process.env.YOUTUBE_API_KEY = 'SamTubeTestYouTubeKey012345';

const { searchVideos } = require('./youtube');

test('official search results include video durations and live status', async t => {
  const originalFetch = global.fetch;
  const requestedPaths = [];
  const searchItems = [
    {
      id: { videoId: 'J7mIBiZGH7g' },
      snippet: {
        title: 'Science documentary duration test',
        channelTitle: 'Science Desk',
        publishedAt: '2020-01-01T00:00:00Z',
        liveBroadcastContent: 'none',
        thumbnails: {}
      }
    },
    {
      id: { videoId: 'dQw4w9WgXcQ' },
      snippet: {
        title: 'Science documentary short test',
        channelTitle: 'Science Desk',
        publishedAt: '2020-01-01T00:00:00Z',
        liveBroadcastContent: 'none',
        thumbnails: {}
      }
    },
    {
      id: { videoId: '9bZkp7q19f0' },
      snippet: {
        title: 'Live science documentary test',
        channelTitle: 'Science Desk',
        publishedAt: '2020-01-01T00:00:00Z',
        liveBroadcastContent: 'live',
        thumbnails: {}
      }
    }
  ];

  global.fetch = async input => {
    const url = new URL(input);
    requestedPaths.push(url.pathname);
    if (url.pathname.endsWith('/search')) {
      return { ok: true, json: async () => ({ items: searchItems }) };
    }
    if (url.pathname.endsWith('/videos')) {
      return {
        ok: true,
        json: async () => ({
          items: [
            { id: 'J7mIBiZGH7g', contentDetails: { duration: 'PT1H2M3S' } },
            { id: 'dQw4w9WgXcQ', contentDetails: { duration: 'PT42S' } }
          ]
        })
      };
    }
    throw new Error(`Unexpected YouTube API request: ${url.pathname}`);
  };
  t.after(() => {
    global.fetch = originalFetch;
  });

  const result = await searchVideos({ q: 'science documentary', language: 'en', limit: 3 });
  const durationsById = new Map(result.videos.map(video => [video.id, video.duration]));

  assert.equal(durationsById.get('J7mIBiZGH7g'), '1:02:03');
  assert.equal(durationsById.get('dQw4w9WgXcQ'), '0:42');
  assert.equal(durationsById.get('9bZkp7q19f0'), 'LIVE');
  assert.ok(requestedPaths.some(path => path.endsWith('/videos')));
});
