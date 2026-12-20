const test = require('node:test');
const assert = require('node:assert/strict');
const { mountExperienceRoutes } = require('../server/experience');

function setup(queryImpl = async () => ({ rows: [], rowCount: 0 })) {
  const routes = new Map();
  const app = {};
  for (const method of ['get','post','patch']) app[method] = (path, ...handlers) => routes.set(`${method.toUpperCase()} ${path}`, handlers);
  const requireAdmin = (_req,_res,next) => next();
  const optionalUser = (_req,_res,next) => next();
  mountExperienceRoutes(app,{query:queryImpl,requireAdmin,optionalUser});
  return routes;
}
function response() {
  return { statusCode:200, body:null, status(n){this.statusCode=n;return this;}, json(v){this.body=v;return this;} };
}
test('newsletter rejects malformed email without writing', async () => {
  let called=false;
  const routes=setup(async()=>{called=true;return {rows:[],rowCount:1};});
  const handler=routes.get('POST /api/newsletter').at(-1);
  const res=response();
  await handler({body:{email:'not-an-email'}},res);
  assert.equal(res.statusCode,400);
  assert.equal(called,false);
});
test('newsletter stores a normalized email', async () => {
  let args;
  const routes=setup(async(_sql,values)=>{args=values;return {rows:[],rowCount:1};});
  const handler=routes.get('POST /api/newsletter').at(-1);
  const res=response();
  await handler({body:{email:'  TEST@Example.com  '}},res);
  assert.equal(res.statusCode,201);
  assert.equal(args[0],'test@example.com');
});
test('wholesale inquiry validates and stores user-submitted details', async () => {
  let args;
  const routes=setup(async(_sql,values)=>{args=values;return {rows:[{id:'inquiry-1'}],rowCount:1};});
  const handler=routes.get('POST /api/wholesale-inquiry').at(-1);
  const res=response();
  await handler({body:{name:'Customer',email:'customer@example.com',message:'Please send wholesale pricing',estimated_units:20}},res);
  assert.equal(res.statusCode,201);
  assert.equal(args[0],'Customer');
  assert.equal(args[1],'customer@example.com');
  assert.equal(args[3],20);
});
test('public reviews query is restricted to approved records', async () => {
  let sql;
  const routes=setup(async(statement)=>{sql=statement;return {rows:[],rowCount:0};});
  const handler=routes.get('GET /api/reviews').at(-1);
  const res=response();
  await handler({query:{}},res);
  assert.match(sql,/r\.status = 'approved'/);
  assert.equal(res.statusCode,200);
});
test('admin review moderation route is protected by admin middleware', () => {
  const routes=setup();
  const handlers=routes.get('PATCH /api/admin/reviews/:id');
  assert.equal(handlers.length,2);
});

test('admin email is sent with the Ramat Essence Luxe branded template', async () => {
  const oldKey = process.env.RESEND_API_KEY;
  const oldFrom = process.env.EMAIL_FROM;
  const oldSiteUrl = process.env.SITE_URL;
  const oldFetch = global.fetch;
  let sent;
  process.env.RESEND_API_KEY = 're_test_key';
  process.env.EMAIL_FROM = 'Ramat Essence Luxe <mail@ramatessenceluxe.com>';
  process.env.SITE_URL = 'https://ramat-essence-luxe-iilz.onrender.com/';
  global.fetch = async (_url, options) => {
    sent = JSON.parse(options.body);
    return { ok: true, json: async () => ({ id: 'email_test_123' }) };
  };
  try {
    const routes = setup(async () => ({ rows: [{ id: 'email-log-1' }], rowCount: 1 }));
    const handler = routes.get('POST /api/admin/email/send').at(-1);
    const res = response();
    await handler({ body: { to: ' RamatLuxe@example.com ', subject: 'A test message', body: 'Hello <script>\nWelcome.' } }, res);
    assert.equal(res.statusCode, 201);
    assert.deepEqual(sent.to, ['ramatluxe@example.com']);
    assert.match(sent.html, /RAMAT ESSENCE LUXE/);
    assert.match(sent.html, /https:\/\/ramat-essence-luxe-iilz\.onrender\.com\/assets\/logo\.png/);
    assert.match(sent.html, /Hello &lt;script&gt;/);
    assert.doesNotMatch(sent.html, /<script>/);
    assert.match(sent.text, /Ramat Essence Luxe/);
  } finally {
    global.fetch = oldFetch;
    if (oldKey === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = oldKey;
    if (oldFrom === undefined) delete process.env.EMAIL_FROM; else process.env.EMAIL_FROM = oldFrom;
    if (oldSiteUrl === undefined) delete process.env.SITE_URL; else process.env.SITE_URL = oldSiteUrl;
  }
});
