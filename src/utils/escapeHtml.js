const HTML_ENTITIES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
  '{': '&#123;',
  '}': '&#125;'
}

const escapeHtml = (value) =>
  String(value).replace(/[&<>"'{}]/g, (character) => HTML_ENTITIES[character])

module.exports = escapeHtml
