/* Receives the contact form at /api/contact and emails it to CONTACT_TO (wrangler.jsonc).
   Every other address on the site is a static file and never reaches this code. */

const TOPICS = {
  oqfy: 'OQfy clinical platform',
  oqgen: 'OQgen AI diagnostics',
  partnership: 'Partnership or investment',
  research: 'Research collaboration',
  other: 'Other',
};
const MAX_BODY = 64 * 1024;

// One line, no control characters, so a field can't add email headers.
const line = (data, name, max) =>
  String(data.get(name) ?? '').replace(/[\p{Cc}\p{Zl}\p{Zp}\s]+/gu, ' ').trim().slice(0, max);

const reply = (status, error) =>
  Response.json(error ? { success: false, error } : { success: true }, { status, headers: { 'Cache-Control': 'no-store' } });

async function contact(request, env) {
  if (request.method !== 'POST') {
    return new Response('Method not allowed', { status: 405, headers: { Allow: 'POST' } });
  }
  // Browsers always send Origin with a POST, so this stops other sites from using the form.
  if (request.headers.get('Origin') !== new URL(request.url).origin) return reply(403, 'forbidden');
  if (Number(request.headers.get('Content-Length')) > MAX_BODY) return reply(413, 'too_large');

  let data;
  try { data = await request.formData(); } catch { return reply(400, 'invalid'); }

  // Hidden from people. Only bots fill it in, and they are told it worked.
  if (data.get('website')) return reply(200);

  const name = [line(data, 'fname', 80), line(data, 'lname', 80)].filter(Boolean).join(' ');
  const email = line(data, 'email', 254);
  const org = line(data, 'org', 160);
  const topic = TOPICS[data.get('interest')] ?? 'Not selected';
  const message = String(data.get('message') ?? '').replace(/\r\n?/g, '\n').trim().slice(0, 5000);
  if (!name || !message || !/^[^\s@<>(),;:"\\[\]]+@[^\s@<>(),;:"\\[\]]+\.[^\s@<>(),;:"\\[\]]+$/.test(email)) {
    return reply(400, 'invalid');
  }

  const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
  if (env.CONTACT_LIMIT && !(await env.CONTACT_LIMIT.limit({ key: ip })).success) return reply(429, 'too_many');

  try {
    await env.EMAIL.send({
      to: env.CONTACT_TO,
      from: { email: env.CONTACT_FROM, name: 'OQTEX website' },
      replyTo: email,
      subject: `Website message from ${name} (${topic})`,
      text: `Name: ${name}\nEmail: ${email}\nOrganization: ${org || 'Not given'}\nInterested in: ${topic}\n\n${message}\n\n--\nSent from the contact form on oqtex.net. Reply to this email to answer ${name}.\n`,
    });
  } catch (e) {
    // The code says what to fix, for example an inbox that is not verified. No visitor details are logged.
    console.error('Contact email failed:', e?.code ?? e?.name ?? 'unknown');
    return reply(502, 'not_sent');
  }
  return reply(200);
}

export default {
  fetch(request, env) {
    if (new URL(request.url).pathname === '/api/contact') return contact(request, env);
    return env.ASSETS.fetch(request);
  },
};
