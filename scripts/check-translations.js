'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const htmlPath = path.join(root, 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8');
const errors = [];

const translationMatch = html.match(/const translations=(\{[\s\S]*?\});\s*let lang=/);
if (!translationMatch) {
  console.error('FAIL: could not locate the translations object in index.html');
  process.exit(1);
}

let translations;
try {
  translations = vm.runInNewContext('(' + translationMatch[1] + ')', Object.create(null), { timeout: 1000 });
} catch (error) {
  console.error('FAIL: translations object is not valid JavaScript:', error.message);
  process.exit(1);
}

for (const locale of ['pt', 'en']) {
  if (!translations[locale] || typeof translations[locale] !== 'object') {
    errors.push('Missing locale: ' + locale);
  }
}

const attributes = [
  { name: 'data-i', property: 'text' },
  { name: 'data-ph', property: 'placeholder' },
  { name: 'data-aria', property: 'aria-label' }
];

for (const attribute of attributes) {
  const pattern = new RegExp(attribute.name + '="([^"]+)"', 'g');
  for (const match of html.matchAll(pattern)) {
    const key = match[1];
    for (const locale of ['pt', 'en']) {
      if (!translations[locale] || typeof translations[locale][key] !== 'string') {
        errors.push('Missing ' + locale + ' translation for ' + attribute.name + '="' + key + '"');
      }
    }
  }
}

const controls = html.match(/<(?:input|textarea)\b[^>]*>/g) || [];
for (const control of controls) {
  if (/\bplaceholder=/.test(control) && !/\bdata-ph=/.test(control)) {
    errors.push('Input placeholder is not translated: ' + control.slice(0, 100));
  }
}

if (!html.includes("document.documentElement.lang=lang==='pt'?'pt-PT':'en'")) {
  errors.push('The document language attribute is not updated when the language changes.');
}

if (!html.includes("el.placeholder=t(el.dataset.ph)")) {
  errors.push('Translated placeholders are not applied by render().');
}

if (!html.includes('Preview only: payments are not active.') || !html.includes('Pré-visualização: pagamentos ainda não estão ativos.')) {
  errors.push('The pricing page must clearly disclose that payments are not active.');
}

const disabledCheckoutButtons = html.match(/<button[^>]*disabled[^>]*data-i="planUnavailable"[^>]*>/g) || [];
if (disabledCheckoutButtons.length !== 2) {
  errors.push('Paid plan buttons must remain disabled until a real payment provider is configured.');
}

if (html.includes('AI_API_KEY') || html.includes('sk_live_') || html.includes('sk_test_')) {
  errors.push('A secret or provider API key reference must not be present in client-side HTML.');
}

if (html.includes('NEXORA')) {
  errors.push('Old NEXORA branding remains in index.html.');
}

if (errors.length) {
  console.error('QUELVIXA checks failed:');
  for (const error of errors) console.error('- ' + error);
  process.exit(1);
}

const totalKeys = new Set([
  ...[...html.matchAll(/data-i="([^"]+)"/g)].map(match => match[1]),
  ...[...html.matchAll(/data-ph="([^"]+)"/g)].map(match => match[1]),
  ...[...html.matchAll(/data-aria="([^"]+)"/g)].map(match => match[1])
]).size;

console.log('QUELVIXA checks passed. Both languages cover ' + totalKeys + ' dynamic UI keys.');
console.log('Pricing buttons are safely disabled because payments are not configured.');
