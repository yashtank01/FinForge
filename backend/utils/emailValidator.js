const { Resolver } = require('dns').promises;

const STRICT_EMAIL_REGEX =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

const BLOCKED_DOMAINS = new Set([
  'email.com',
  'example.com',
  'example.org',
  'example.net',
  'test.com',
  'testing.com',
  'fake.com',
  'dummy.com',
  'invalid.com',
  'abc.com',
  'xyz.com',
  'sample.com',
  'mailinator.com',
  'tempmail.com',
  'temp-mail.org',
  '10minutemail.com',
  'guerrillamail.com',
  'guerrillamail.org',
  'yopmail.com',
  'throwaway.email',
  'trashmail.com',
  'sharklasers.com',
  'getnada.com',
  'dispostable.com',
  'maildrop.cc',
  'fakeinbox.com',
  'localhost',
]);

const FAKE_LOCAL_PARTS = new Set([
  'abc',
  'abcd',
  'xyz',
  'fake',
  'dummy',
  'asdf',
  'qwerty',
  '1234',
  '12345',
  '123456',
  'noemail',
  'none',
  'null',
]);

const DOMAIN_TYPO_SUGGESTIONS = {
  'gmial.com': 'gmail.com',
  'gmai.com': 'gmail.com',
  'gmal.com': 'gmail.com',
  'gmail.con': 'gmail.com',
  'gmail.co': 'gmail.com',
  'yaho.com': 'yahoo.com',
  'yahoo.con': 'yahoo.com',
  'outlok.com': 'outlook.com',
  'hotmal.com': 'hotmail.com',
  'hotmail.con': 'hotmail.com',
};

async function resolveMxWithTimeout(domain, timeoutMs = 3000) {
  const defaultResolver = new Resolver();
  const fallbackResolver = new Resolver();
  fallbackResolver.setServers(['8.8.8.8', '1.1.1.1']);

  const queryWithTimeout = async (resolver) => {
    const timer = new Promise((_, reject) => {
      const id = setTimeout(() => {
        clearTimeout(id);
        const err = new Error('DNS lookup timeout');
        err.code = 'ETIMEOUT';
        reject(err);
      }, timeoutMs);
    });
    return Promise.race([resolver.resolveMx(domain), timer]);
  };

  try {
    return await queryWithTimeout(defaultResolver);
  } catch (err) {
    if (err.code === 'ECONNREFUSED') {
      return queryWithTimeout(fallbackResolver);
    }
    throw err;
  }
}

/**
 * Validates email syntax, rejects fake/placeholder/disposable domains, and checks DNS MX records.
 */
async function validateEmailAddress(rawEmail, { skipDns = false } = {}) {
  const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';

  if (!email || email.length > 254 || !STRICT_EMAIL_REGEX.test(email)) {
    return { valid: false, email, message: 'Please provide a valid email address.' };
  }

  const [localPart, domain] = email.split('@');
  if (!localPart || localPart.length > 64 || localPart.includes('..') || domain.includes('..')) {
    return { valid: false, email, message: 'Please provide a valid email address.' };
  }

  const tld = domain.split('.').pop();
  if (!tld || tld.length < 2 || /^\d+$/.test(tld)) {
    return { valid: false, email, message: 'Email domain must have a valid extension (e.g. .com).' };
  }

  if (DOMAIN_TYPO_SUGGESTIONS[domain]) {
    return {
      valid: false,
      email,
      message: `Invalid email domain. Did you mean ${localPart}@${DOMAIN_TYPO_SUGGESTIONS[domain]}?`,
    };
  }

  if (BLOCKED_DOMAINS.has(domain)) {
    return {
      valid: false,
      email,
      message: 'Placeholder or disposable email domains (like email.com) are not allowed. Use a real email address.',
    };
  }

  if (FAKE_LOCAL_PARTS.has(localPart)) {
    return {
      valid: false,
      email,
      message: 'Please enter your real email address instead of a placeholder.',
    };
  }

  if (!skipDns) {
    try {
      const mxRecords = await resolveMxWithTimeout(domain);
      if (!Array.isArray(mxRecords) || mxRecords.length === 0) {
        return {
          valid: false,
          email,
          message: 'This email domain cannot receive mail. Please use a valid email address.',
        };
      }
    } catch (err) {
      if (err.code === 'ENOTFOUND' || err.code === 'ENODATA' || err.code === 'ENOTIMP') {
        return {
          valid: false,
          email,
          message: 'Email domain does not exist or has no mail server. Please use a real email address.',
        };
      }
      // On transient DNS/network timeout, do not block valid users
    }
  }

  return { valid: true, email };
}

module.exports = {
  validateEmailAddress,
  BLOCKED_DOMAINS,
  FAKE_LOCAL_PARTS,
  DOMAIN_TYPO_SUGGESTIONS,
};
