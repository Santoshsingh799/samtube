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

test('search returns no more videos than the requested page size', async t => {
  const originalFetch = global.fetch;
  const ids = ['J7mIBiZGH7g', 'dQw4w9WgXcQ', '9bZkp7q19f0'];
  global.fetch = async input => {
    const url = new URL(input);
    if (url.pathname.endsWith('/search')) {
      return {
        ok: true,
        json: async () => ({
          items: ids.map((videoId, index) => ({
            id: { videoId },
            snippet: {
              title: `Science documentary performance test ${index}`,
              channelTitle: 'Science Desk',
              publishedAt: '2020-01-01T00:00:00Z',
              thumbnails: {}
            }
          }))
        })
      };
    }
    if (url.pathname.endsWith('/videos')) {
      return {
        ok: true,
        json: async () => ({ items: ids.map(id => ({ id, contentDetails: { duration: 'PT10M' } })) })
      };
    }
    throw new Error(`Unexpected YouTube API request: ${url.pathname}`);
  };
  t.after(() => {
    global.fetch = originalFetch;
  });

  const result = await searchVideos({
    q: 'science documentary page-size regression',
    language: 'en',
    limit: 2
  });

  assert.equal(result.videos.length, 2);
  assert.equal(result.pendingVideos.length, 1);
  assert.equal(result.videos.length + result.pendingVideos.length, ids.length);
});

test('general keyword search preserves YouTube matches without discovery curation', async t => {
  const originalFetch = global.fetch;
  const ids = ['J7mIBiZGH7g', 'dQw4w9WgXcQ', '9bZkp7q19f0'];
  let searchUrl;
  global.fetch = async input => {
    const url = new URL(input);
    if (url.pathname.endsWith('/search')) {
      searchUrl = url;
      return {
        ok: true,
        json: async () => ({
          items: ids.map((videoId, index) => ({
            id: { videoId },
            snippet: {
              title: [
                'AI-generated music video status template',
                'Funny cat meme 2027',
                'Latest music performance'
              ][index],
              channelTitle: 'YouTube Channel',
              publishedAt: '2027-01-02T00:00:00Z',
              thumbnails: {}
            }
          }))
        })
      };
    }
    if (url.pathname.endsWith('/videos')) {
      return {
        ok: true,
        json: async () => ({ items: ids.map(id => ({ id, contentDetails: { duration: 'PT2M' } })) })
      };
    }
    throw new Error(`Unexpected YouTube API request: ${url.pathname}`);
  };
  t.after(() => {
    global.fetch = originalFetch;
  });

  const result = await searchVideos({ q: 'comedy videos', language: 'all', limit: 3 });

  assert.deepEqual(result.videos.map(video => video.id), ids);
  assert.equal(result.pendingVideos.length, 0);
  assert.equal(searchUrl.searchParams.get('q'), 'comedy videos');
  assert.equal(searchUrl.searchParams.has('publishedBefore'), false);
});

test('general keyword search surfaces upstream failures instead of returning empty results', async t => {
  const originalFetch = global.fetch;
  const originalApiKey = process.env.YOUTUBE_API_KEY;
  delete process.env.YOUTUBE_API_KEY;
  global.fetch = async () => {
    throw new Error('YouTube connection failed');
  };
  t.after(() => {
    global.fetch = originalFetch;
    if (originalApiKey === undefined) delete process.env.YOUTUBE_API_KEY;
    else process.env.YOUTUBE_API_KEY = originalApiKey;
  });

  await assert.rejects(
    searchVideos({ q: 'upstream failure regression', language: 'all', limit: 1 }),
    /YouTube connection failed/
  );
});
