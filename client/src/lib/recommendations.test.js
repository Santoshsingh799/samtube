import assert from 'node:assert/strict';
import test from 'node:test';
import { buildPersonalizedQuery } from './recommendations.js';

test('uses discovery when there are no local preferences', () => {
  assert.equal(buildPersonalizedQuery(), '');
});

test('builds a search from liked and recently watched topics', () => {
  const liked = [{ title: 'Quantum physics explained in Hindi', channel: 'Physics Academy' }];
  const history = [{ title: 'Quantum mechanics for beginners', channel: 'Science Classroom' }];
  const query = buildPersonalizedQuery(liked, history);

  assert.match(query, /quantum/);
  assert.match(query, /physics|mechanics/);
  assert.doesNotMatch(query, /explained|hindi|for/);
});

test('recognizes Hindi topic words without common filler words', () => {
  const query = buildPersonalizedQuery([{ title: 'महाभारत की कहानी और कृष्ण लीला' }]);

  assert.match(query, /महाभारत/);
  assert.match(query, /कृष्ण/);
  assert.doesNotMatch(query, /की|और/);
});
