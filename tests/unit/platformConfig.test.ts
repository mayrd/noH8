import { describe, test, expect } from 'vitest';
import {
  PLATFORM_CONFIGS,
  getMatchesForPlatform,
  getAllMatches,
  matchPlatformForUrl,
} from '../../src/content/platformConfig';

const EXPECTED_INSTAGRAM_MATCHES = [
  'https://www.instagram.com/*',
  'https://m.instagram.com/*',
  'https://instagram.com/*',
];

describe('PlatformConfig', () => {
  test('defines a config entry for every supported platform', () => {
    expect(Object.keys(PLATFORM_CONFIGS).sort()).toEqual([
      'facebook',
      'instagram',
      'tiktok',
      'youtube',
    ]);
  });

  test('instagram config includes the domains that should be parsed in the browser', () => {
    expect(getMatchesForPlatform('instagram')).toEqual(EXPECTED_INSTAGRAM_MATCHES);
    expect(PLATFORM_CONFIGS.instagram.matches).toContain('https://www.instagram.com/*');
  });

  test('youtube config is scoped to youtube hosts only', () => {
    expect(getMatchesForPlatform('youtube')).toEqual([
      'https://www.youtube.com/*',
      'https://m.youtube.com/*',
    ]);
  });

  test('getAllMatches flattens the matches across every platform', () => {
    const all = getAllMatches();
    expect(all).toContain('https://www.instagram.com/*');
    expect(all).toContain('https://www.facebook.com/*');
    expect(all).toContain('https://www.tiktok.com/*');
  });

  test('matchPlatformForUrl resolves desktop and mobile platform URLs accurately', () => {
    expect(matchPlatformForUrl('https://www.youtube.com/watch?v=abc')).toBe('youtube');
    expect(matchPlatformForUrl('https://m.youtube.com/shorts/123')).toBe('youtube');
    expect(matchPlatformForUrl('https://instagram.com/p/xyz/')).toBe('instagram');
    expect(matchPlatformForUrl('https://www.facebook.com/reel/123')).toBe('facebook');
    expect(matchPlatformForUrl('https://www.tiktok.com/@user/video/1')).toBe('tiktok');
    expect(matchPlatformForUrl('https://example.com/page')).toBeNull();
    expect(matchPlatformForUrl('not-a-url')).toBeNull();
  });
});