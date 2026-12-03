// Shared helpers for the API routes. Files starting with "_" are not exposed as routes by Vercel.
const crypto = require('crypto');
const { createClient } = require('@supabase/supabase-js');

function supabaseAdmin() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  return createClient(url, key, { auth: { persistSession: false } });
}

// PayFast expects PHP-style urlencode(): spaces as "+", uppercase hex.
const pfEncode = (v) =>
  encodeURIComponent(String(v).trim())
    .replace(/%20/g, '+')
    .replace(/[!'()*~]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());

// When we create a payment, empty values are left out; for an ITN, PayFast signs every posted field.
function paramString(data, { skipEmpty }) {
  return Object.keys(data)
    .filter((k) => k !== 'signature')
    .filter((k) => !skipEmpty || (data[k] !== undefined && data[k] !== null && String(data[k]).trim() !== ''))
    .map((k) => `${k}=${pfEncode(data[k] == null ? '' : data[k])}`)
    .join('&');
}

function signature(data, passphrase, opts) {
  let str = paramString(data, opts);
  if (passphrase) str += `&passphrase=${pfEncode(passphrase)}`;
  return crypto.createHash('md5').update(str).digest('hex');
}

const pfHost = () => (process.env.PAYFAST_SANDBOX === 'true' ? 'sandbox.payfast.co.za' : 'www.payfast.co.za');

function siteUrl(req) {
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  return (process.env.SITE_URL || `https://${host}`).replace(/\/$/, '');
}

// PayFast wants a South African mobile number as digits only (e.g. 0821234567); otherwise we omit it.
function cleanCell(phone) {
  let d = String(phone || '').replace(/\D/g, '');
  if (d.startsWith('27') && d.length === 11) d = '0' + d.slice(2);
  return /^0\d{9}$/.test(d) ? d : '';
}

// Builds the signed field set the browser posts to PayFast.
function buildPayment(req, { id, type, amount, itemName, itemDescription, name, email, phone }) {
  const site = siteUrl(req);
  const first = String(name || '').trim().split(/\s+/);
  const data = {
    merchant_id: process.env.PAYFAST_MERCHANT_ID,
    merchant_key: process.env.PAYFAST_MERCHANT_KEY,
    return_url: `${site}/?payment=success&type=${type}`,
    cancel_url: `${site}/?payment=cancelled&type=${type}`,
    notify_url: `${site}/api/payfast-itn`,
    name_first: first[0] || '',
    name_last: first.slice(1).join(' '),
    email_address: email || '',
    cell_number: cleanCell(phone),
    m_payment_id: id,
    amount: Number(amount).toFixed(2),
    item_name: itemName,
    item_description: itemDescription || '',
    custom_str1: type
  };
  const fields = {};
  Object.keys(data).forEach((k) => { if (data[k] !== '' && data[k] != null) fields[k] = data[k]; });
  fields.signature = signature(fields, process.env.PAYFAST_PASSPHRASE, { skipEmpty: true });
  return { action: `https://${pfHost()}/eng/process`, fields };
}

function readJson(req) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;
  try { return JSON.parse(req.body || '{}'); } catch (e) { return {}; }
}

const str = (v, max) => String(v == null ? '' : v).trim().slice(0, max);

module.exports = { supabaseAdmin, pfEncode, paramString, signature, pfHost, siteUrl, buildPayment, readJson, str };
