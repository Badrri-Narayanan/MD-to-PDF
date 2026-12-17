const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Escapes text for use in HTML content and attribute values. */
export const escapeHtml = text => String(text).replace(/[&<>"']/g, ch => ESCAPES[ch]);
