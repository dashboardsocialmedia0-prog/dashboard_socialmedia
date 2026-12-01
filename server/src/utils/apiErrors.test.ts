import { describe, it, expect } from 'vitest';
import { mapGoogleApiError } from './apiErrors.js';

describe('Google / YouTube API Error Mapping', () => {
  it('maps missing refresh token', () => {
    const res = mapGoogleApiError({ errorCode: 'no_refresh_token' });
    expect(res.code).toBe('NO_REFRESH_TOKEN');
    expect(res.message).toBe('Google login did not return a refresh token');
    expect(res.isTokenRevoked).toBe(false);
  });

  it('maps YouTube Data API v3 disabled', () => {
    const res = mapGoogleApiError({
      status: 403,
      reason: 'accessNotConfigured',
      rawMessage: 'YouTube Data API v3 has not been used in project 123',
    });
    expect(res.code).toBe('YOUTUBE_DATA_API_DISABLED');
    expect(res.message).toBe('YouTube Data API v3 is not enabled in your Google Cloud project');
    expect(res.isTokenRevoked).toBe(false);
  });

  it('maps YouTube Analytics API disabled', () => {
    const res = mapGoogleApiError({
      status: 403,
      rawMessage: 'YouTube Analytics API has not been used or is disabled',
    });
    expect(res.code).toBe('YOUTUBE_ANALYTICS_API_DISABLED');
    expect(res.message).toBe('YouTube Analytics API is not enabled');
    expect(res.isTokenRevoked).toBe(false);
  });

  it('maps OAuth Testing mode access_denied', () => {
    const res = mapGoogleApiError({ errorCode: 'access_denied' });
    expect(res.code).toBe('OAUTH_TESTING_MODE');
    expect(res.message).toContain('test user');
    expect(res.isTokenRevoked).toBe(false);
  });

  it('maps redirect_uri_mismatch and invalid_client', () => {
    expect(mapGoogleApiError({ errorCode: 'redirect_uri_mismatch' }).code).toBe('REDIRECT_URI_MISMATCH');
    expect(mapGoogleApiError({ errorCode: 'invalid_client' }).code).toBe('INVALID_CLIENT');
  });

  it('maps no YouTube channel and quota exceeded', () => {
    expect(mapGoogleApiError({ errorCode: 'no_youtube_channel' }).code).toBe('NO_YOUTUBE_CHANNEL');
    expect(mapGoogleApiError({ status: 403, reason: 'quotaExceeded' }).code).toBe('QUOTA_EXCEEDED');
  });

  it('marks TOKEN_REVOKED only on invalid_grant or 401', () => {
    const res = mapGoogleApiError({ status: 401, errorCode: 'invalid_grant' });
    expect(res.code).toBe('TOKEN_REVOKED');
    expect(res.isTokenRevoked).toBe(true);
  });
});
