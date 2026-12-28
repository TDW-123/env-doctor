const SENSITIVE_KEY_PATTERN =
  /(SECRET|KEY|TOKEN|PASSWORD|PASS|PWD|AUTH|CREDENTIAL|PRIVATE|CERT|JWT|SIGNING|SALT|HASH|COOKIE|SESSION|WEBHOOK|DSN|DATABASE_URL|REDIS_URL|MONGO|CONNECTION_STRING)/i;

const SECRET_VALUE_PREFIXES = [
  'sk_',
  'pk_live_',
  'ghp_',
  'gho_',
  'github_pat_',
  'xoxb-',
  'xoxp-',
  'AIza',
];

const URL_WITH_USERINFO_PATTERN = /^([a-zA-Z][a-zA-Z0-9+.-]*:\/\/)([^/\s@]+)@(.+)$/;

export function isSensitiveKey(key: string): boolean {
  return SENSITIVE_KEY_PATTERN.test(key);
}

export function looksLikeSecretValue(value: string): boolean {
  for (const prefix of SECRET_VALUE_PREFIXES) {
    if (value.startsWith(prefix)) {
      return true;
    }
  }
  if (value.startsWith('eyJ')) {
    const segments = value.split('.');
    if (segments.length === 3 && segments.every((segment) => segment.length > 0)) {
      return true;
    }
  }
  return false;
}

export function hasUrlCredentials(value: string): boolean {
  return URL_WITH_USERINFO_PATTERN.test(value);
}

export function maskUrlCredentials(value: string): string {
  const match = URL_WITH_USERINFO_PATTERN.exec(value);
  if (!match) {
    return value;
  }
  const protocol = match[1] ?? '';
  const userInfo = match[2] ?? '';
  const rest = match[3] ?? '';
  const colonIndex = userInfo.indexOf(':');
  if (colonIndex !== -1) {
    const user = userInfo.slice(0, colonIndex);
    return `${protocol}${user}:****@${rest}`;
  }
  return `${protocol}****@${rest}`;
}

export function maskValue(key: string, value: string, forceSecret = false): string {
  if (value === '') {
    return '(empty)';
  }

  const containsUrlCreds = hasUrlCredentials(value);
  const sensitive = forceSecret || isSensitiveKey(key) || looksLikeSecretValue(value);

  if (sensitive) {
    if (containsUrlCreds && !forceSecret) {
      return maskUrlCredentials(value);
    }
    if (value.length <= 8) {
      return '********';
    }
    return `${value.slice(0, 4)}****`;
  }

  if (containsUrlCreds) {
    return maskUrlCredentials(value);
  }

  return value;
}
