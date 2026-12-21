const sanitizeHtml = require('sanitize-html');

const YT = /^https:\/\/(www\.)?(youtube\.com|youtube-nocookie\.com)\/embed\//i;

const articleOptions = {
  allowedTags: ['h1', 'h2', 'h3', 'h4', 'p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'blockquote', 'ul', 'ol', 'li', 'a', 'img', 'figure', 'figcaption',
    'table', 'thead', 'tbody', 'tr', 'th', 'td', 'iframe', 'video', 'source', 'hr', 'span', 'div', 'code', 'pre', 'sub', 'sup'],
  allowedAttributes: {
    a: ['href', 'title', 'target', 'rel'],
    img: ['src', 'alt', 'title', 'width', 'height', 'loading'],
    iframe: ['src', 'width', 'height', 'allowfullscreen', 'frameborder', 'title', 'allow', 'referrerpolicy'],
    video: ['src', 'controls', 'poster', 'width', 'height'],
    source: ['src', 'type'],
    td: ['colspan', 'rowspan'], th: ['colspan', 'rowspan'],
    div: ['data-youtube-video'],
    '*': ['class', 'style'],
  },
  allowedStyles: { '*': { 'text-align': [/^(left|right|center|justify)$/] }, figure: { width: [/^\d{1,3}(\.\d+)?%$/] } },
  allowedSchemes: ['http', 'https', 'mailto', 'tel'],
  allowedSchemesByTag: { img: ['http', 'https'] },
  allowedIframeHostnames: ['www.youtube.com', 'youtube.com', 'www.youtube-nocookie.com'],
  transformTags: {
    iframe: (tag, attribs) => ({ tagName: 'iframe', attribs: { ...attribs, referrerpolicy: 'strict-origin-when-cross-origin', allow: 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share' } }),
    a: (tag, attribs) => ({ tagName: 'a', attribs: { ...attribs, rel: 'noopener noreferrer nofollow', ...(attribs.target ? { target: '_blank' } : {}) } }),
  },
  exclusiveFilter: (frame) => frame.tag === 'iframe' && !YT.test(frame.attribs.src || ''),
};

const richText = (html) => sanitizeHtml(String(html || ''), articleOptions);
const plain = (s) => sanitizeHtml(String(s ?? ''), { allowedTags: [], allowedAttributes: {} }).trim();

module.exports = { richText, plain };
