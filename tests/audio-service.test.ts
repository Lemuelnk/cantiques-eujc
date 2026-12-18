import assert from 'node:assert/strict';
import test from 'node:test';
import type {AudioTrack, Hymn, HymnVersion} from '../src/core/types';
import {
  formatAudioStorageSize,
  formatDurationSec,
  getAllPlayableTracksForHymn,
  getAudioTrackKey,
  getOtherAudioVersions,
  getTracksForHymnVersion,
  hymnHasPlayableAudio,
  isAllowedAudioUrl,
  isPlayableAudioTrack,
  resolveAudioVariantI18nKey,
} from '../src/services/audioService';
import {
  hasInvalidTokenHeaderChars,
  normalizeAdminToken,
  resolveAdminApiEndpoint,
  saveAdminEndpointTarget,
} from '../src/services/adminReportService';
import {
  detectApiEnvironment,
  isDevHostname,
  isSafeHttpsUrl,
  PUBLIC_AUDIO_MAX_BYTES,
  REPORT_API_ENDPOINTS,
  resolveReportApiEndpointForHost,
  validatePublicAudioFile,
} from '../src/services/reportService';

function makeTrack(overrides: Partial<AudioTrack> = {}): AudioTrack {
  return {
    id: 'track-1',
    url: 'https://audio.lnk-studio.com/cantiques/lesson-12/track-1.mp3',
    source_type: 'hosted_audio',
    ...overrides,
  };
}

function makeVersion(overrides: Partial<HymnVersion> = {}): HymnVersion {
  return {
    id: 'v-fr',
    language: {code: 'fr', label: 'Français'},
    title: 'Cantique test',
    content: [],
    ...overrides,
  };
}

test('isAllowedAudioUrl permits HTTPS and localhost HTTP while rejecting unsafe protocols', () => {
  assert.equal(isAllowedAudioUrl('https://audio.lnk-studio.com/cantiques/test.mp3'), true);
  assert.equal(isAllowedAudioUrl('https://audio-dev.lnk-studio.com/cantiques/test.mp3'), true);
  assert.equal(isAllowedAudioUrl('  https://cdn.example.com/audio.m4a  '), true);
  assert.equal(isAllowedAudioUrl('http://localhost:3000/sample.mp3'), true);
  assert.equal(isAllowedAudioUrl('http://127.0.0.1:8787/sample.mp3'), true);

  assert.equal(isAllowedAudioUrl('http://example.com/sample.mp3'), false);
  assert.equal(isAllowedAudioUrl('javascript:alert(1)'), false);
  assert.equal(isAllowedAudioUrl('file:///sdcard/music.mp3'), false);
  assert.equal(isAllowedAudioUrl(''), false);
  assert.equal(isAllowedAudioUrl('not-a-valid-url'), false);
});

test('isPlayableAudioTrack excludes youtube_ref and invalid URLs', () => {
  assert.equal(isPlayableAudioTrack(null), false);
  assert.equal(isPlayableAudioTrack(undefined), false);
  assert.equal(
    isPlayableAudioTrack(
      makeTrack({
        source_type: 'youtube_ref',
        url: 'https://www.youtube.com/watch?v=abc123',
      }),
    ),
    false,
  );
  assert.equal(
    isPlayableAudioTrack(makeTrack({url: 'http://insecure.example.com/test.mp3'})),
    false,
  );
  assert.equal(isPlayableAudioTrack(makeTrack({source_type: 'hosted_audio'})), true);
  assert.equal(
    isPlayableAudioTrack(
      makeTrack({source_type: 'local_ref', url: 'https://audio.lnk-studio.com/test.aac'}),
    ),
    true,
  );
});

test('getAudioTrackKey prefers trimmed id and falls back to trimmed url', () => {
  assert.equal(getAudioTrackKey({id: ' aud-1 ', url: 'https://audio.lnk-studio.com/a.mp3'}), 'aud-1');
  assert.equal(getAudioTrackKey({id: '  ', url: ' https://audio.lnk-studio.com/a.mp3 '}), 'https://audio.lnk-studio.com/a.mp3');
});

test('getTracksForHymnVersion merges version and matching hymn tracks cleanly without duplicates', () => {
  const frTrack = makeTrack({id: 'aud-fr', language_code: 'fr'});
  const sharedTrack = makeTrack({
    id: 'aud-shared',
    url: 'https://audio.lnk-studio.com/cantiques/shared.mp3',
  });
  const swTrack = makeTrack({
    id: 'aud-sw',
    language_code: 'sw',
    url: 'https://audio.lnk-studio.com/cantiques/sw.mp3',
  });
  const ytTrack = makeTrack({
    id: 'aud-yt',
    source_type: 'youtube_ref',
    url: 'https://youtu.be/xyz',
  });

  const vFr = makeVersion({
    id: 'v-fr',
    language: {code: 'fr', label: 'Français'},
    audio: [frTrack, ytTrack],
  });
  const vSw = makeVersion({
    id: 'v-sw',
    language: {code: 'sw', label: 'Swahili'},
    audio: [],
  });

  const hymn: Hymn = {
    id: 'h-1',
    title: 'Hymne 1',
    versions: [vFr, vSw],
    audio: [
      makeTrack({id: 'aud-fr', language_code: 'fr'}), // duplicate ID of version track
      sharedTrack,
      swTrack,
    ],
  };

  const frTracks = getTracksForHymnVersion(hymn, vFr);
  assert.deepEqual(
    frTracks.map((t) => t.id),
    ['aud-fr', 'aud-shared'],
  );

  const swTracks = getTracksForHymnVersion(hymn, vSw);
  assert.deepEqual(
    swTracks.map((t) => t.id),
    ['aud-shared', 'aud-sw'],
  );

  assert.deepEqual(
    getAllPlayableTracksForHymn(hymn).map((t) => t.id),
    ['aud-fr', 'aud-shared', 'aud-sw'],
  );
});

test('getOtherAudioVersions and hymnHasPlayableAudio detect audio across language versions', () => {
  const vFr = makeVersion({id: 'v-fr', language: {code: 'fr', label: 'Français'}, audio: []});
  const vSw = makeVersion({
    id: 'v-sw',
    language: {code: 'sw', label: 'Swahili'},
    audio: [makeTrack({id: 'aud-sw', language_code: 'sw'})],
  });
  const vLn = makeVersion({
    id: 'v-ln',
    language: {code: 'ln', label: 'Lingala'},
    audio: [makeTrack({id: 'aud-yt', source_type: 'youtube_ref', url: 'https://youtu.be/abc'})],
  });

  const hymn: Hymn = {
    id: 'h-multi',
    title: 'Multi',
    versions: [vFr, vSw, vLn],
  };

  assert.equal(hymnHasPlayableAudio(hymn), true);
  const othersFromFr = getOtherAudioVersions(hymn, vFr);
  assert.equal(othersFromFr.length, 1);
  assert.equal(othersFromFr[0]?.index, 1);
  assert.equal(othersFromFr[0]?.version.id, 'v-sw');

  const noAudioHymn: Hymn = {
    id: 'h-none',
    title: 'Sans audio',
    versions: [vFr, vLn],
  };
  assert.equal(hymnHasPlayableAudio(noAudioHymn), false);
});

test('resolveAudioVariantI18nKey maps known variants and falls back to other', () => {
  assert.equal(resolveAudioVariantI18nKey('vocal'), 'audio.variantVocal');
  assert.equal(resolveAudioVariantI18nKey('instrumental'), 'audio.variantInstrumental');
  assert.equal(resolveAudioVariantI18nKey('choir'), 'audio.variantChoir');
  assert.equal(resolveAudioVariantI18nKey('accompaniment'), 'audio.variantAccompaniment');
  assert.equal(resolveAudioVariantI18nKey('other'), 'audio.variantOther');
  assert.equal(resolveAudioVariantI18nKey(undefined), 'audio.variantOther');
});

test('formatDurationSec and formatAudioStorageSize format edge cases accurately', () => {
  assert.equal(formatDurationSec(0), '00:00');
  assert.equal(formatDurationSec(225), '03:45');
  assert.equal(formatDurationSec(3665), '1:01:05');
  assert.equal(formatDurationSec(-5), '00:00');
  assert.equal(formatDurationSec(Number.NaN), '00:00');

  assert.equal(formatAudioStorageSize(0), '0 Mo');
  assert.equal(formatAudioStorageSize(-100), '0 Mo');
  assert.equal(formatAudioStorageSize(Number.NaN), '0 Mo');
  assert.equal(formatAudioStorageSize(512), '1 Ko');
  assert.equal(formatAudioStorageSize(10_123_579), '9.7 Mo');
});

test('validatePublicAudioFile enforces size, extension, and MIME constraints', () => {
  assert.equal(
    validatePublicAudioFile({name: 'empty.mp3', size: 0, type: 'audio/mpeg'}).ok,
    false,
  );
  assert.equal(
    validatePublicAudioFile({
      name: 'huge.mp3',
      size: PUBLIC_AUDIO_MAX_BYTES + 1,
      type: 'audio/mpeg',
    }).ok,
    false,
  );
  assert.equal(
    validatePublicAudioFile({name: 'payload.html', size: 1024, type: 'audio/mpeg'}).ok,
    false,
  );
  assert.equal(
    validatePublicAudioFile({name: 'script.js', size: 1024, type: 'application/javascript'}).ok,
    false,
  );
  assert.equal(
    validatePublicAudioFile({name: 'chorale.mp3', size: 1024, type: 'text/plain'}).ok,
    false,
  );

  const mp3Result = validatePublicAudioFile({
    name: 'cantique-12.mp3',
    size: 2_048_000,
    type: 'audio/mpeg',
  });
  assert.equal(mp3Result.ok, true);
  if (mp3Result.ok) {
    assert.equal(mp3Result.extension, 'mp3');
    assert.equal(mp3Result.mimeType, 'audio/mpeg');
  }

  const m4aFallback = validatePublicAudioFile({
    name: 'enregistrement.m4a',
    size: 1_500_000,
    type: 'video/mp4',
  });
  assert.equal(m4aFallback.ok, true);
  if (m4aFallback.ok) {
    assert.equal(m4aFallback.extension, 'm4a');
    assert.equal(m4aFallback.mimeType, 'audio/mp4');
  }
});

test('isSafeHttpsUrl only permits HTTPS URLs', () => {
  assert.equal(isSafeHttpsUrl('https://audio.lnk-studio.com/a.mp3'), true);
  assert.equal(isSafeHttpsUrl('http://audio.lnk-studio.com/a.mp3'), false);
  assert.equal(isSafeHttpsUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpsUrl(''), false);
});

test('isDevHostname and detectApiEnvironment distinguish DEV and PROD hosts accurately', () => {
  assert.equal(isDevHostname('dev-cantiques-eujc.lnk-studio.com'), true);
  assert.equal(isDevHostname('dev-cantiques-eujc.pages.dev'), true);
  assert.equal(isDevHostname('a1b2c3.dev-cantiques-eujc.pages.dev'), true);
  assert.equal(isDevHostname('dev.cantiques-eujc.pages.dev'), true);
  assert.equal(isDevHostname('cantiques-eujc-dev.pages.dev'), true);
  assert.equal(isDevHostname('a1b2c3.cantiques-eujc-dev.pages.dev'), true);
  assert.equal(isDevHostname('cantiques-eujc-refonte.pages.dev'), true);
  assert.equal(isDevHostname('localhost'), true);
  assert.equal(isDevHostname('example.run.app'), true);
  assert.equal(isDevHostname('cantiques-eujc.lnk-studio.com'), false);
  assert.equal(isDevHostname('cantiques-eujc.pages.dev'), false);

  assert.equal(detectApiEnvironment(REPORT_API_ENDPOINTS.dev), 'dev');
  assert.equal(detectApiEnvironment('https://dev-lnk-studio.pages.dev/api/cantiques-reports'), 'dev');
  assert.equal(detectApiEnvironment('https://lnk-studio-dev.pages.dev/api/cantiques-reports'), 'dev');
  assert.equal(detectApiEnvironment(REPORT_API_ENDPOINTS.prod), 'prod');
  assert.equal(detectApiEnvironment('https://lnk-studio.pages.dev/api/cantiques-reports'), 'prod');
  assert.equal(detectApiEnvironment('https://example.com/api'), 'unknown');

  assert.equal(
    resolveReportApiEndpointForHost('dev-cantiques-eujc.lnk-studio.com', REPORT_API_ENDPOINTS.prod),
    REPORT_API_ENDPOINTS.dev,
  );
  assert.equal(
    resolveReportApiEndpointForHost('dev-cantiques-eujc.pages.dev', REPORT_API_ENDPOINTS.prod),
    REPORT_API_ENDPOINTS.dev,
  );
  assert.equal(
    resolveReportApiEndpointForHost('cantiques-eujc.lnk-studio.com', REPORT_API_ENDPOINTS.prod),
    REPORT_API_ENDPOINTS.prod,
  );
  assert.equal(
    resolveReportApiEndpointForHost('cantiques-eujc.lnk-studio.com', undefined),
    REPORT_API_ENDPOINTS.prod,
  );
  assert.equal(
    resolveReportApiEndpointForHost('preview.example.com', undefined, 'development'),
    REPORT_API_ENDPOINTS.dev,
  );
});

test('normalizeAdminToken cleans whitespace, quotes, zero-width chars, and Bearer prefix', () => {
  assert.equal(normalizeAdminToken('  my_secret_token \n'), 'my_secret_token');
  assert.equal(normalizeAdminToken('Bearer my_secret_token'), 'my_secret_token');
  assert.equal(normalizeAdminToken('bearer  "my_secret_token" '), 'my_secret_token');
  assert.equal(normalizeAdminToken('"\u200Bmy_secret_token\uFEFF"'), 'my_secret_token');
  assert.equal(normalizeAdminToken("'Bearer abc-123'"), 'abc-123');

  assert.equal(hasInvalidTokenHeaderChars('abc-123_XYZ'), false);
  assert.equal(hasInvalidTokenHeaderChars('abc 123'), true);
  assert.equal(hasInvalidTokenHeaderChars('abcé123'), true);

  saveAdminEndpointTarget('dev');
  assert.equal(resolveAdminApiEndpoint(), REPORT_API_ENDPOINTS.dev);
  saveAdminEndpointTarget('prod');
  assert.equal(resolveAdminApiEndpoint(), REPORT_API_ENDPOINTS.prod);
  saveAdminEndpointTarget('auto');
});
