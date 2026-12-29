import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {get} from 'node:http';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import {fileURLToPath} from 'node:url';
import {chromium, devices} from 'playwright';

const cwd = fileURLToPath(new URL('../', import.meta.url));
const root = new URL('http://127.0.0.1:8765/');
const server = spawn('python3', ['-m', 'http.server', root.port, '--bind', root.hostname], {
  cwd, stdio: 'ignore',
});
let browser;
try {
  let ready = false;
  for (let attempt = 0; attempt < 50; attempt++) {
    if (server.exitCode !== null) throw Error('Local web server failed to start');
    ready = await new Promise(resolve => {
      const probe = get(root, response => {
        response.on('end', () => resolve(response.statusCode === 200));
        response.on('error', () => resolve(false));
        response.resume();
      });
      probe.setTimeout(1000, () => probe.destroy());
      probe.on('error', () => resolve(false));
    });
    if (ready) break;
    await delay(100);
  }
  assert(ready, 'Local web server did not start');
  browser = await chromium.launch({
    ...(process.env.SMOKE_CHROME ? {executablePath: process.env.SMOKE_CHROME} : {}),
  });
  const errors = [];
  let blockedWrites = 0;
  async function makeContext(options = {}) {
    const context = await browser.newContext({...devices['iPhone 13'], ...options});
    await context.route('**/*', route => {
      const request = route.request();
      if (!['GET', 'HEAD'].includes(request.method())) blockedWrites++;
      if (new URL(request.url()).origin === root.origin && ['GET', 'HEAD'].includes(request.method())) {
        return route.continue();
      }
      return route.abort();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    page.on('pageerror', err => errors.push(err.message));
    return {context, page};
  }
  const {context, page} = await makeContext();
  const go = path => page.goto(new URL(path, root).href, {waitUntil:'domcontentloaded'});
  const field = page.locator('#service-field');
  async function expectValue(value) {
    await field.waitFor();
    assert.equal(await field.inputValue(), value);
  }

  await go('');
  const panel = page.getByRole('region', {name:'Preferenze cookie'});
  await panel.waitFor();
  await panel.getByRole('button', {name:'Rifiuta tutti'}).click();
  await panel.waitFor({state:'hidden'});
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await page.locator('.mobile-nav-toggle').click();
  await page.locator('.mobile-nav-active #navmenu').getByRole('link',{name:'Servizi', exact:true}).click();
  await page.waitForURL('**/services.html');
  await page.locator('#perizie').getByRole('link',{name:'Preventivo per una perizia giurata'}).click();
  await page.waitForURL('**/preventivo.html?servizio=perizie-giurate');
  await expectValue('Perizie Giurate');
  await field.selectOption({label:'Certificazioni Energetiche (APE)'});
  await expectValue('Certificazioni Energetiche (APE)');
  await page.getByRole('button', {name:'Preferenze cookie', exact:true}).click();
  await panel.getByRole('button', {name:'Salva preferenze'}).waitFor();

  // No form submission. Use a fresh local session to exercise a change in a second tab.
  await page.evaluate(() => localStorage.removeItem('cd_consent_v1'));
  await page.goto(new URL('/preventivo.html?servizio=urbanistica', root).href, { waitUntil: 'load' });
  const formCookies = page.locator('#cd-consent');
  await formCookies.waitFor({state:'visible'});
  const notice = formCookies.locator('a[href="privacy.html"]');
  assert.equal(await notice.getAttribute('target'), '_blank');
  assert.match(await notice.getAttribute('rel'), /noopener/);
  const oldDoc = await page.locator('form #subject-field').elementHandle();
  const otherPage = await context.newPage();
  await otherPage.goto(new URL('/privacy.html', root).href, {waitUntil:'load'});
  await otherPage.locator('#cd-consent [data-action="reject"]').click();
  await page.locator('#cd-consent[hidden]').waitFor({state:'attached', timeout:5000});
  assert.equal(await oldDoc.evaluate(el => el.isConnected), true, 'Form must stay open');
  await otherPage.close();
  await oldDoc.dispose();
  await expectValue('Pratiche Urbanistiche e Catastali');
  assert.equal(await page.locator('.php-email-form [required]').count(), 8);
  assert.equal(await page.locator('.php-email-form[novalidate]').count(), 0);
  const subject = page.locator('#subject-field');
  await go('services.html');
  const links = await page.locator('article a[href^="preventivo.html?servizio="]').evaluateAll(
    list => list.map(link => link.getAttribute('href'))
  );
  for (const [service, expected] of [
    ['perizie-tecniche', 'Perizie Tecniche'],
    ['ristrutturazioni', 'Ristrutturazioni'],
    ['progettazione', 'Progettazione'],
    ['consulenza', 'Consulenza Tecnica'],
    ['gse', 'Pratiche GSE'],
    ['dico', 'Certificazioni Impianti (DICO)'],
    ['urbanistica', 'Pratiche Urbanistiche e Catastali'],
    ['enea', 'Pratiche ENEA e Asseverazioni'],
    ['perizie-giurate', 'Perizie Giurate'],
    ['perizie-danni-infiltrazioni', 'Perizie danni e infiltrazioni'],
    ['distacco-termico', 'Perizia distacco impianto termico condominiale'],
    ['stima-immobiliare', 'Perizie di Stima'],
    ['catasto', 'Pratiche Urbanistiche e Catastali'],
    ['sanatorie', 'Sanatorie Urbanistiche'],
    ['docfa', 'Pratiche Urbanistiche e Catastali'],
    ['ape', 'Certificazioni Energetiche (APE)'],
  ]) {
    const href = 'preventivo.html?servizio=' + service;
    assert.ok(links.includes(href), href);
    await go(href);
    await expectValue(expected);
    assert.ok((await subject.inputValue()).trim().length > 0);
    await subject.fill('Oggetto personalizzato');
    await field.selectOption({label:service === 'ape' ? 'Ristrutturazioni' : 'Certificazioni Energetiche (APE)'});
    assert.equal(await subject.inputValue(), 'Oggetto personalizzato');
  }

  await go('portfolio-perizia-stima-giurata-abitazione.html');
  await page.locator('a[href="preventivo.html?servizio=perizie-giurate"]').click();
  await page.waitForURL('**/preventivo.html?servizio=perizie-giurate');
  await expectValue('Perizie Giurate');
  for (const suffix of ['', '?servizio=sconosciuto', '?servizio=perizie-giurate&servizio=perizie-giurate']) {
    await go('preventivo.html' + suffix);
    await expectValue('');
  }
  for (const route of ['preventivo.html', 'contact.html']) {
    await go(route);
    const menu = page.getByRole('button', {name:'Menu principale'});
    await menu.focus();
    await page.keyboard.press('Enter');
    assert.equal(await menu.getAttribute('aria-expanded'), 'true');
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.textContent.trim()), 'Home');
    await page.keyboard.press('Escape');
    assert.equal(await menu.getAttribute('aria-expanded'), 'false');
    assert(await menu.evaluate(button => button === document.activeElement));
    const box = await menu.boundingBox();
    assert(box && box.width >= 44 && box.height >= 44, 'Menu target is at least 44 px');
  }
  await context.close();

  const noJs = await makeContext({javaScriptEnabled:false});
  await noJs.page.goto(new URL('preventivo.html?servizio=perizie-giurate',root).href);
  const manual = noJs.page.locator('#service-field');
  assert.equal(await manual.inputValue(), '');
  await manual.selectOption({label:'Perizie Giurate'});
  assert.equal(await manual.inputValue(), 'Perizie Giurate');
  await noJs.context.close();
  assert.deepEqual(errors, [], 'Browser runtime errors');
  assert.equal(blockedWrites, 0, 'No form should attempt to send data');
  console.log('PASS: mobile menu, cookie controls, both quote links, editable choice and fallbacks; no submissions');
} finally {
  await browser?.close();
  if (server.exitCode === null) {
    server.kill();
    await once(server, 'exit');
  }
}
