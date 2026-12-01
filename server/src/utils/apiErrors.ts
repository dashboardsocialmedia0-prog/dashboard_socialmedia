export interface MappedApiError {
  code: string;
  message: string;
  isTokenRevoked: boolean;
}

export function mapGoogleApiError(params: {
  status?: number;
  reason?: string;
  rawMessage?: string;
  errorCode?: string;
}): MappedApiError {
  const status = params.status;
  const reason = (params.reason || '').toLowerCase();
  const msg = (params.rawMessage || '').toLowerCase();
  const errCode = (params.errorCode || '').toLowerCase();

  if (errCode === 'no_refresh_token' || msg.includes('did not return a refresh token')) {
    return {
      code: 'NO_REFRESH_TOKEN',
      message: 'Google login did not return a refresh token',
      isTokenRevoked: false,
    };
  }

  if (
    msg.includes('youtube data api v3 has not been used') ||
    msg.includes('accessnotconfigured') ||
    reason === 'accessnotconfigured'
  ) {
    return {
      code: 'YOUTUBE_DATA_API_DISABLED',
      message: 'YouTube Data API v3 is not enabled in your Google Cloud project',
      isTokenRevoked: false,
    };
  }

  if (msg.includes('youtube analytics api') && (msg.includes('not been used') || msg.includes('disabled'))) {
    return {
      code: 'YOUTUBE_ANALYTICS_API_DISABLED',
      message: 'YouTube Analytics API is not enabled',
      isTokenRevoked: false,
    };
  }

  if (errCode === 'access_denied' || msg.includes('testing') || msg.includes('test user')) {
    return {
      code: 'OAUTH_TESTING_MODE',
      message: 'Your Google account is not added as a test user (OAuth consent screen is in Testing mode)',
      isTokenRevoked: false,
    };
  }

  if (errCode === 'redirect_uri_mismatch' || msg.includes('redirect_uri_mismatch')) {
    return {
      code: 'REDIRECT_URI_MISMATCH',
      message: 'Redirect URI mismatch: check your Google Cloud Console redirect URI',
      isTokenRevoked: false,
    };
  }

  if (errCode === 'invalid_client' || msg.includes('invalid_client')) {
    return {
      code: 'INVALID_CLIENT',
      message: 'Invalid client ID or client secret',
      isTokenRevoked: false,
    };
  }

  if (errCode === 'no_youtube_channel' || msg.includes('no youtube channel') || msg.includes('channel not found')) {
    return {
      code: 'NO_YOUTUBE_CHANNEL',
      message: 'Signed-in Google account has no YouTube channel',
      isTokenRevoked: false,
    };
  }

  if (reason === 'quotaexceeded' || reason === 'dailylimitexceeded' || msg.includes('quota')) {
    return {
      code: 'QUOTA_EXCEEDED',
      message: 'YouTube API quota exceeded',
      isTokenRevoked: false,
    };
  }

  if (errCode === 'invalid_grant' || msg.includes('invalid_grant') || status === 401) {
    return {
      code: 'TOKEN_REVOKED',
      message: 'Reconnect needed — Token expired or revoked',
      isTokenRevoked: true,
    };
  }

  return {
    code: 'NETWORK_OR_SERVER',
    message: `Network or server error: ${params.rawMessage || `HTTP ${status || 'unknown'}`}`,
    isTokenRevoked: false,
  };
}
