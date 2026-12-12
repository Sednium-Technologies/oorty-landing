// Pure validation utilities for the Sednium Oorty contact form

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Validates contact form fields and returns structured per-field errors.
 * @param {{ name?: string, email?: string, subject?: string, message?: string }} fields
 * @returns {{ valid: boolean, errors: Record<string, string> }}
 */
export function validateContactForm(fields = {}) {
  const errors = {};
  const name = String(fields.name ?? '').trim();
  const email = String(fields.email ?? '').trim();
  const subject = String(fields.subject ?? '').trim();
  const message = String(fields.message ?? '').trim();

  if (name.length < 2) {
    errors.name = 'Please enter your name (at least 2 characters).';
  }

  if (!email) {
    errors.email = 'Please enter your email address.';
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = 'Please enter a valid email address.';
  }

  if (!subject) {
    errors.subject = 'Please select a topic for your message.';
  }

  if (message.length < 10) {
    errors.message = 'Please enter a message of at least 10 characters.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
