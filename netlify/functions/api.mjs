/* Rally co-driver API — profili, deonice i tabele vremena.
 *
 *  GET    /api/me                         ko sam ja + moj profil
 *  DELETE /api/account                    briše moj profil, vremena i nalog (odobrene deonice ostaju, bez imena)
 *  POST   /api/profile                    napravi/izmeni profil {nickname, car}
 *  GET    /api/stages                     odobrene deonice (?status=pending: moji predlozi, admin vidi sve)
 *  GET    /api/stages/:id                 jedna deonica sa linijom puta
 *  POST   /api/stages                     predlog nove deonice (admin: odmah odobrena)
 *  GET    /api/stages/:id/proposal        admin: jedan predlog za pregled (link iz maila); ništa ne menja
 *  POST   /api/stages/:id/review          admin: {action: 'approve'|'reject', name?, kind?, target_kmh?}
 *  DELETE /api/stages/:id                 admin: brisanje deonice
 *  GET    /api/stages/:id/leaderboard     tabela: najbolja vožnja svakog vozača
 *  GET    /api/stages/:id/runs            sve vožnje svih vozača (?offset=, po 100) + moje vožnje
 *  POST   /api/stages/:id/events          admin: termin trke {name, starts_at, ends_at}
 *  POST   /api/stages/:id/events/:eid     admin: izmena termina
 *  DELETE /api/stages/:id/events/:eid     admin: brisanje termina i njegove tabele
 *  POST   /api/stages/:id/start           admin: mesto starta i cilja na kružnoj stazi {start_m}
 *  POST   /api/stages/:id/line            admin: start i cilj deonice A→B {track, from_m, to_m}; dužina se računa ponovo
 *  POST   /api/stages/:id/publish         admin: objavljuje nacrt kad je putanja izračunata po putu
 *  POST   /api/stages/:id/accuracy        admin: {accuracy: 'confirmed'|'approximate'}
 *  POST   /api/runs                       upis vremena {stage_id, time_ms, max_kmh, jump}
 */
import { getDatabase } from '@netlify/database';
import { getUser, admin as identityAdmin } from '@netlify/identity';

const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
const fail = (status, error) => json({ error }, status);

/* ---------- pomoćne funkcije ---------- */
function isAdmin(user) {
  if (!user) return false;
  if ((user.roles || []).includes('admin')) return true;
  const list = (process.env.ADMIN_EMAILS || '').toLowerCase().split(',').map((s) => s.trim()).filter(Boolean);
  return !!user.email && list.includes(user.email.toLowerCase());
}

function routeLength(coords) {
  const R = 6371000, rad = Math.PI / 180;
  let d = 0;
  for (let i = 1; i < coords.length; i++) {
    const [la1, lo1] = coords[i - 1], [la2, lo2] = coords[i];
    const a = Math.sin((la2 - la1) * rad / 2) ** 2 + Math.cos(la1 * rad) * Math.cos(la2 * rad) * Math.sin((lo2 - lo1) * rad / 2) ** 2;
    d += 2 * R * Math.asin(Math.sqrt(a));
  }
  return d;
}

/* deo linije od from do to (metri); granice se računaju između tačaka, a ostale tačke ostaju iste */
function cutLine(c, from, to) {
  const m = [0]; for (let i = 1; i < c.length; i++) m.push(m[i - 1] + routeLength([c[i - 1], c[i]]));
  const L = m[m.length - 1];
  const at = (s) => { for (let i = 1; i < m.length; i++) if (m[i] >= s) { const t = m[i] > m[i - 1] ? (s - m[i - 1]) / (m[i] - m[i - 1]) : 0; return [0, 1].map((k) => Math.round((c[i - 1][k] + (c[i][k] - c[i - 1][k]) * t) * 1e6) / 1e6); } return c[c.length - 1]; };
  return [from <= 0.5 ? c[0] : at(from), ...c.filter((_, i) => m[i] > from + 0.5 && m[i] < to - 0.5), to >= L - 0.5 ? c[c.length - 1] : at(to)];
}

function cleanText(v, max) {
  if (v == null) return null;
  const s = String(v).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  return s ? s.slice(0, max) : null;
}

function validCoords(c) {
  if (!Array.isArray(c) || c.length < 2 || c.length > 6000) return null;
  const out = [];
  for (const p of c) {
    if (!Array.isArray(p) || p.length < 2) return null;
    const la = Number(p[0]), lo = Number(p[1]);
    if (!Number.isFinite(la) || !Number.isFinite(lo) || Math.abs(la) > 90 || Math.abs(lo) > 180) return null;
    out.push([Math.round(la * 1e6) / 1e6, Math.round(lo * 1e6) / 1e6]);
  }
  return out;
}

const targetMs = (stage) => (stage.kind === 'regularity' && stage.target_kmh ? Math.round(stage.length_m / (stage.target_kmh / 3.6) * 1000) : null);

function stageOut(s, withCoords) {
  const o = {
    id: s.id, name: s.name, description: s.description, kind: s.kind, target_kmh: s.target_kmh,
    length_m: s.length_m, status: s.status, created_at: s.created_at, target_ms: targetMs(s),
    start: s.coords ? s.coords[0] : undefined, end: s.coords ? s.coords[s.coords.length - 1] : undefined,
    author: s.author || undefined, runs: s.runs != null ? Number(s.runs) : undefined,
    best_ms: s.best_ms != null ? Number(s.best_ms) : undefined, best_diff: s.best_diff != null ? Number(s.best_diff) : undefined,
    group: s.grp || undefined, variant: s.variant || undefined, sort: s.sort || 0, place: s.place || undefined,
    loop: !!s.loop, official_m: s.official_m || undefined, start_m: Number(s.start_m) || 0, timing: s.timing || 'open', descriptions: s.descriptions || undefined
  };
  if (s.info) {
    // visina važi samo dok su start i cilj tamo gde je izmerena
    const f = s.info, near = (e, p) => e.alt != null && e.at && p && routeLength([e.at, p]) < 100;
    o.accuracy = s.accuracy || undefined; o.road = f.road || undefined;
    if (s.status === 'draft' || f.start.at) { o.start_label = f.start.label; o.finish_label = f.finish.label; }
    if (near(f.start, o.start) && near(f.finish, o.end)) o.climb_m = f.finish.alt - f.start.alt;
  }
  if (o.timing === 'events') o.event = s.event || null; // termin koji upravo traje, ili null: merenje je zaključano
  if (withCoords) o.coords = s.coords;
  return o;
}

const eventOut = (e) => ({ id: e.id, name: e.name, starts_at: new Date(e.starts_at).toISOString(), ends_at: new Date(e.ends_at).toISOString() });
const isNow = (e, now = Date.now()) => new Date(e.starts_at).getTime() <= now && now <= new Date(e.ends_at).getTime();

/* ---------- mail administratoru o novom predlogu (Resend) ---------- */
const MAIL_TO = 'rallycodriver.info@gmail.com';
const MAIL_FROM = 'Rally co-driver <onboarding@resend.dev>';
const escHtml = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function proposalMail(stage, driver, origin) {
  const link = `${origin}/?predlog=${Number(stage.id)}`;
  const reg = stage.kind === 'regularity';
  const rows = [
    ['Deonica', stage.name],
    ['Opis', stage.description || 'bez opisa'],
    ['Vrsta', reg ? 'Regularnost (javni put)' : 'Zatvorena staza'],
    ['Ciljna brzina', reg ? `${stage.target_kmh} km/h` : 'nema (pobeđuje najbrže vreme)'],
    ['Dužina', `${(stage.length_m / 1000).toFixed(2).replace('.', ',')} km`],
    ['Predlaže', driver]
  ];
  return {
    from: MAIL_FROM, to: [MAIL_TO], subject: `Novi predlog deonice: ${stage.name}`,
    // sve što je korisnik upisao prolazi kroz escHtml
    html: `<div style="font-family:Arial,sans-serif;font-size:16px;color:#111"><h2 style="margin:0 0 16px">Novi predlog deonice</h2>
<table cellpadding="0" cellspacing="0">${rows.map(([k, v]) => `<tr><td style="padding:6px 18px 6px 0;color:#666;vertical-align:top">${escHtml(k)}</td><td style="padding:6px 0"><b>${escHtml(v)}</b></td></tr>`).join('')}</table>
<p style="margin:24px 0"><a href="${escHtml(link)}" style="background:#FFD400;color:#000;font-weight:bold;text-decoration:none;padding:14px 22px;border-radius:12px;display:inline-block">Otvori predlog</a></p>
<p style="color:#666;font-size:14px">Otvaranje linka ništa ne odobrava. Deonicu odobravaš ili odbijaš u aplikaciji, prijavljen kao administrator.</p></div>`,
    text: `Novi predlog deonice\n\n${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\nOtvori predlog: ${link}\n\nOtvaranje linka ništa ne odobrava.`
  };
}

/* šalje mail; ključ postoji samo u Netlify promenljivoj RESEND_API_KEY */
export async function sendMail(mail, { key = process.env.RESEND_API_KEY, fetcher = fetch } = {}) {
  if (!key) throw new Error('RESEND_API_KEY nije podešen');
  const r = await fetcher('https://api.resend.com/emails', {
    method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(mail), signal: AbortSignal.timeout(6000)
  });
  if (!r.ok) throw new Error(`Resend ${r.status}: ${(await r.text().catch(() => '')).slice(0, 300)}`);
}

/* ---------- glavni ruter (db i user se ubacuju, da može da se testira) ---------- */
export async function handle(req, { db, user, deleteIdentity, mail = sendMail }) {
  const url = new URL(req.url);
  const parts = url.pathname.replace(/^\/api\/?/, '').split('/').filter(Boolean);
  const method = req.method;
  const sql = db.sql;
  const body = method === 'POST' ? await req.json().catch(() => ({})) : {};
  const admin = isAdmin(user);

  async function myProfile() {
    if (!user) return null;
    const rows = await sql`SELECT user_id, nickname, car FROM profiles WHERE user_id = ${user.id}`;
    return rows[0] || null;
  }

  // GET /api/me
  if (parts[0] === 'me' && method === 'GET') {
    if (!user) return json({ user: null, profile: null, admin: false });
    return json({ user: { id: user.id, email: user.email, name: user.name || null }, profile: await myProfile(), admin });
  }

  // DELETE /api/account — uvek samo sopstveni nalog: id dolazi iz proverene prijave, nikad iz zahteva
  if (parts[0] === 'account' && !parts[1] && method === 'DELETE') {
    if (!user) return fail(401, 'login');
    await sql`UPDATE stages SET created_by = 'deleted' WHERE created_by = ${user.id} AND status = 'approved'`;
    await sql`DELETE FROM stages WHERE created_by = ${user.id}`;      // neodobreni i odbijeni predlozi
    await sql`DELETE FROM runs WHERE user_id = ${user.id}`;
    await sql`DELETE FROM profiles WHERE user_id = ${user.id}`;
    // nalog ide poslednji: ako ovo ne uspe, vozač je i dalje prijavljen i može da pokuša ponovo
    try { await deleteIdentity(user.id); } catch (e) { console.error('deleteIdentity', e); return fail(502, 'identity'); }
    return json({ ok: true });
  }

  // POST /api/profile
  if (parts[0] === 'profile' && method === 'POST') {
    if (!user) return fail(401, 'login');
    const nickname = cleanText(body.nickname, 20);
    const car = cleanText(body.car, 40);
    if (!nickname || nickname.length < 3 || !/^[\p{L}\p{N} _.\-]+$/u.test(nickname)) return fail(400, 'nickname');
    const taken = await sql`SELECT 1 FROM profiles WHERE lower(nickname) = lower(${nickname}) AND user_id <> ${user.id}`;
    if (taken.length) return fail(409, 'nickname_taken');
    await sql`INSERT INTO profiles (user_id, nickname, car) VALUES (${user.id}, ${nickname}, ${car})
              ON CONFLICT (user_id) DO UPDATE SET nickname = EXCLUDED.nickname, car = EXCLUDED.car`;
    return json({ profile: await myProfile() });
  }

  // /api/stages ...
  if (parts[0] === 'stages') {
    const id = parts[1] ? Number(parts[1]) : null;
    if (parts[1] && !Number.isInteger(id)) return fail(404, 'not_found');

    // GET /api/stages
    if (!id && method === 'GET') {
      if (url.searchParams.get('status') === 'pending') {
        if (!user) return fail(401, 'login');
        const rows = admin
          ? await sql`SELECT s.*, p.nickname AS author FROM stages s LEFT JOIN profiles p ON p.user_id = s.created_by
                      WHERE s.status = 'pending' ORDER BY s.created_at DESC LIMIT 200`
          : await sql`SELECT s.*, p.nickname AS author FROM stages s LEFT JOIN profiles p ON p.user_id = s.created_by
                      WHERE s.created_by = ${user.id} AND s.status <> 'approved' ORDER BY s.created_at DESC LIMIT 50`;
        return json({ stages: rows.map((s) => stageOut(s, true)) });
      }
      const rows = await sql`
        SELECT s.*, COUNT(r.id) AS runs, MIN(r.time_ms) AS best_ms, MIN(r.diff_ms) AS best_diff
        FROM stages s LEFT JOIN runs r ON r.stage_id = s.id
        WHERE s.status = 'approved' OR (s.status = 'draft' AND ${admin}) GROUP BY s.id ORDER BY COALESCE(s.grp, s.name), s.sort, s.name LIMIT 500`;
      const live = await sql`SELECT * FROM stage_events WHERE starts_at <= NOW() AND ends_at >= NOW()`;
      for (const e of live) { const s = rows.find((x) => x.id === e.stage_id); if (s) s.event = eventOut(e); }
      return json({ stages: rows.map((s) => stageOut(s, false)) });
    }

    // POST /api/stages  — predlog nove deonice
    if (!id && method === 'POST') {
      if (!user) return fail(401, 'login');
      const prof = await myProfile();
      if (!prof) return fail(403, 'profile');
      const name = cleanText(body.name, 60);
      const description = cleanText(body.description, 300);
      const kind = body.kind === 'closed' ? 'closed' : 'regularity';
      const target = kind === 'regularity' ? Math.round(Number(body.target_kmh)) : null;
      const coords = validCoords(body.coords);
      if (!name || name.length < 3) return fail(400, 'name');
      if (kind === 'regularity' && !(target >= 10 && target <= 130)) return fail(400, 'target');
      if (!coords) return fail(400, 'coords');
      const len = Math.round(routeLength(coords));
      if (len < 200 || len > 50000) return fail(400, 'length');
      if (!admin) {
        const mine = await sql`SELECT COUNT(*) AS n FROM stages WHERE created_by = ${user.id} AND status = 'pending'`;
        if (Number(mine[0].n) >= 10) return fail(429, 'too_many_pending');
      }
      const status = admin ? 'approved' : 'pending';
      const rows = await sql`INSERT INTO stages (name, description, kind, target_kmh, coords, length_m, status, created_by, reviewed_at)
        VALUES (${name}, ${description}, ${kind}, ${target}, ${JSON.stringify(coords)}::jsonb, ${len}, ${status}, ${user.id}, ${admin ? new Date() : null})
        RETURNING *`;
      // predlog je već sačuvan; ako mail ne ode, to se samo zapisuje u dnevnik funkcije
      if (!admin) {
        try { await mail(proposalMail(rows[0], prof.nickname, url.origin)); } catch (e) { console.error('mail o predlogu', rows[0].id, e.message); }
      }
      return json({ stage: stageOut(rows[0], false) }, 201);
    }

    // GET /api/stages/:id/proposal — provera administratora je pre upita, da link nikome ne otkriva da li predlog postoji
    if (id && parts[2] === 'proposal' && method === 'GET') {
      if (!user) return fail(401, 'login');
      if (!admin) return fail(403, 'admin');
      const rows = await sql`SELECT s.*, p.nickname AS author FROM stages s LEFT JOIN profiles p ON p.user_id = s.created_by WHERE s.id = ${id}`;
      return rows[0] ? json({ stage: stageOut(rows[0], true) }) : fail(404, 'not_found');
    }

    if (id) {
      const found = await sql`SELECT * FROM stages WHERE id = ${id}`;
      const stage = found[0];
      if (!stage) return fail(404, 'not_found');
      const visible = stage.status === 'approved' || admin || (user && stage.created_by === user.id);
      if (!visible) return fail(404, 'not_found');
      // termini: server računa po svom satu, nikad po satu telefona
      const events = stage.timing === 'events' ? (await sql`SELECT * FROM stage_events WHERE stage_id = ${id} ORDER BY starts_at DESC`).map(eventOut) : [];
      stage.event = events.find((e) => isNow(e)) || null;
      // tabela se kod takvih staza vodi posebno za svaki termin: izabrani (?event=), inače tekući, inače poslednji
      const wanted = Number(url.searchParams.get('event'));
      const shown = stage.timing === 'events' ? events.find((e) => e.id === wanted) || stage.event || events.find((e) => new Date(e.starts_at) <= new Date()) || null : null;
      const eid = shown ? shown.id : null;
      const noTable = stage.timing === 'events' && !shown;

      // GET /api/stages/:id
      if (!parts[2] && method === 'GET') {
        const o = stageOut(stage, true);
        if (stage.timing === 'events') o.events = events;
        if (admin && stage.info) Object.assign(o, { note: stage.info.note, track: stage.track || stage.coords, cut_from: stage.track ? Number(stage.cut_from) : 0, cut_to: stage.track ? Number(stage.cut_to) : null, track_exact: stage.track_exact });
        // ostali krugovi iste staze: za izbor kruga i da aplikacija prepozna pogrešnu varijantu
        if (stage.grp) {
          const vs = await sql`SELECT * FROM stages WHERE grp = ${stage.grp} AND status = 'approved' ORDER BY sort, id`;
          o.variants = vs.map((v) => ({ id: v.id, name: v.name, variant: v.variant || undefined, length_m: v.length_m, official_m: v.official_m || undefined, start_m: Number(v.start_m) || 0, coords: v.coords }));
        }
        return json({ stage: o });
      }

      // termini trka — samo administrator
      if (parts[2] === 'events') {
        if (!admin) return fail(403, 'admin');
        if (stage.timing !== 'events') return fail(400, 'no_events');
        const evId = parts[3] ? Number(parts[3]) : null;
        if (parts[3] && !events.some((e) => e.id === evId)) return fail(404, 'not_found');
        if (method === 'DELETE' && evId) { await sql`DELETE FROM stage_events WHERE id = ${evId} AND stage_id = ${id}`; return json({ ok: true }); }
        if (method === 'POST') {
          const name = cleanText(body.name, 60), from = new Date(body.starts_at), to = new Date(body.ends_at);
          if (!name || name.length < 3) return fail(400, 'name');
          if (!body.starts_at || !body.ends_at || isNaN(from) || isNaN(to) || to <= from || to - from > 14 * 86400e3) return fail(400, 'dates');
          if (events.some((e) => e.id !== evId && new Date(e.starts_at) < to && from < new Date(e.ends_at))) return fail(409, 'overlap');
          const rows = evId
            ? await sql`UPDATE stage_events SET name = ${name}, starts_at = ${from.toISOString()}, ends_at = ${to.toISOString()} WHERE id = ${evId} RETURNING *`
            : await sql`INSERT INTO stage_events (stage_id, name, starts_at, ends_at) VALUES (${id}, ${name}, ${from.toISOString()}, ${to.toISOString()}) RETURNING *`;
          return json({ event: eventOut(rows[0]) }, evId ? 200 : 201);
        }
        return fail(405, 'method');
      }

      // mesto starta i cilja: koordinate se ne menjaju, pamti se samo pomeraj duž staze; stara vremena važe jer je krug isti
      if (parts[2] === 'start' && method === 'POST') {
        if (!admin) return fail(403, 'admin');
        const m = Number(body.start_m);
        if (!stage.loop || body.start_m == null || !(m >= 0 && m < stage.length_m)) return fail(400, 'start');
        const rows = await sql`UPDATE stages SET start_m = ${Math.round(m * 10) / 10} WHERE id = ${id} RETURNING *`;
        return json({ stage: stageOut(rows[0], false) });
      }

      // DELETE /api/stages/:id
      if (!parts[2] && method === 'DELETE') {
        if (!admin) return fail(403, 'admin');
        await sql`DELETE FROM stages WHERE id = ${id}`;
        return json({ ok: true });
      }

      // start i cilj deonice A→B: menja se putanja, pa se dužina i krivine računaju ponovo
      if (parts[2] === 'line' && method === 'POST') {
        if (!admin) return fail(403, 'admin');
        if (stage.loop || stage.timing !== 'events') return fail(400, 'line');
        const track = validCoords(body.track), from = Number(body.from_m), to = Number(body.to_m);
        if (!track || !(from >= 0) || !(to > from) || to > routeLength(track) * 1.01 + 5) return fail(400, 'line');
        if (!stage.track_exact && JSON.stringify(track) === JSON.stringify(stage.coords)) return fail(400, 'not_ready'); // gruba linija nije putanja
        // usred termina sa upisanim vremenima putanja se ne menja: vremena u istoj tabeli ne bi bila uporediva
        if (stage.event && (await sql`SELECT 1 FROM runs WHERE event_id = ${stage.event.id} LIMIT 1`).length) return fail(409, 'event_runs');
        const coords = cutLine(track, from, to), len = Math.round(routeLength(coords));
        if (len < 200 || len > 50000) return fail(400, 'length');
        const rows = await sql`UPDATE stages SET track = ${JSON.stringify(track)}::jsonb, cut_from = ${from}, cut_to = ${to}, coords = ${JSON.stringify(coords)}::jsonb, length_m = ${len}, track_exact = TRUE
                               WHERE id = ${id} RETURNING *`;
        return json({ stage: stageOut(rows[0], true) });
      }
      if (parts[2] === 'publish' && method === 'POST') {
        if (!admin) return fail(403, 'admin');
        if (stage.status !== 'draft' || !stage.track_exact || Math.abs(stage.length_m / stage.official_m - 1) > 0.05) return fail(400, 'not_ready');
        const rows = await sql`UPDATE stages SET status = 'approved', accuracy = 'approximate', reviewed_at = NOW() WHERE id = ${id} RETURNING *`;
        return json({ stage: stageOut(rows[0], false) });
      }
      if (parts[2] === 'accuracy' && method === 'POST') {
        if (!admin) return fail(403, 'admin');
        if (!stage.accuracy || !['confirmed', 'approximate'].includes(body.accuracy)) return fail(400, 'accuracy');
        const rows = await sql`UPDATE stages SET accuracy = ${body.accuracy} WHERE id = ${id} RETURNING *`;
        return json({ stage: stageOut(rows[0], false) });
      }

      // POST /api/stages/:id/review
      if (parts[2] === 'review' && method === 'POST') {
        if (!admin) return fail(403, 'admin');
        if (stage.status === 'draft') return fail(400, 'not_ready');   // nacrt se objavljuje samo preko /publish
        const action = body.action === 'reject' ? 'rejected' : 'approved';
        const name = cleanText(body.name, 60) || stage.name;
        const kind = body.kind === 'closed' || body.kind === 'regularity' ? body.kind : stage.kind;
        let target = body.target_kmh != null ? Math.round(Number(body.target_kmh)) : stage.target_kmh;
        if (kind === 'closed') target = null;
        if (kind === 'regularity' && !(target >= 10 && target <= 130)) return fail(400, 'target');
        const rows = await sql`UPDATE stages SET status = ${action}, name = ${name}, kind = ${kind}, target_kmh = ${target}, reviewed_at = NOW()
                               WHERE id = ${id} RETURNING *`;
        return json({ stage: stageOut(rows[0], false) });
      }

      // GET /api/stages/:id/leaderboard
      if (parts[2] === 'leaderboard' && method === 'GET') {
        if (stage.status !== 'approved' || noTable) return json({ stage: stageOut(stage, false), event: null, rows: [], me: null });
        const order = stage.kind === 'regularity' ? 'diff' : 'time';
        const best = order === 'diff'
          ? await sql`SELECT DISTINCT ON (r.user_id) r.user_id, r.time_ms, r.diff_ms, r.avg_kmh, r.jump, r.created_at, p.nickname, p.car
                      FROM runs r JOIN profiles p ON p.user_id = r.user_id WHERE r.stage_id = ${id} AND (${eid}::int IS NULL OR r.event_id = ${eid}::int)
                      ORDER BY r.user_id, r.diff_ms ASC, r.created_at ASC`
          : await sql`SELECT DISTINCT ON (r.user_id) r.user_id, r.time_ms, r.diff_ms, r.avg_kmh, r.jump, r.created_at, p.nickname, p.car
                      FROM runs r JOIN profiles p ON p.user_id = r.user_id WHERE r.stage_id = ${id} AND (${eid}::int IS NULL OR r.event_id = ${eid}::int)
                      ORDER BY r.user_id, r.time_ms ASC, r.created_at ASC`;
        const counts = await sql`SELECT user_id, COUNT(*) AS n FROM runs WHERE stage_id = ${id} AND (${eid}::int IS NULL OR event_id = ${eid}::int) GROUP BY user_id`;
        const n = Object.fromEntries(counts.map((c) => [c.user_id, Number(c.n)]));
        best.sort((a, b) => (order === 'diff' ? a.diff_ms - b.diff_ms : a.time_ms - b.time_ms) || new Date(a.created_at) - new Date(b.created_at));
        const rows = best.map((r, i) => ({
          rank: i + 1, nickname: r.nickname, car: r.car, time_ms: r.time_ms, diff_ms: r.diff_ms,
          avg_kmh: r.avg_kmh, jump: r.jump, date: r.created_at, runs: n[r.user_id] || 1, me: !!user && r.user_id === user.id
        }));
        const me = rows.find((r) => r.me) || null;
        return json({ stage: stageOut(stage, false), event: shown, order, rows: rows.slice(0, 100), me });
      }

      // GET /api/stages/:id/runs — sva vremena ikad; isti redosled kao tabela (regularnost: najbliži zadatom vremenu)
      if (parts[2] === 'runs' && method === 'GET') {
        if (stage.status !== 'approved' || noTable) return json({ total: 0, rows: [], mine: [] });
        const offset = Math.min(1e6, Math.max(0, Math.floor(Number(url.searchParams.get('offset'))) || 0));
        const reg = stage.kind === 'regularity';
        const rows = reg
          ? await sql`SELECT r.*, p.nickname, p.car FROM runs r JOIN profiles p ON p.user_id = r.user_id WHERE r.stage_id = ${id} AND (${eid}::int IS NULL OR r.event_id = ${eid}::int)
                      ORDER BY r.diff_ms ASC, r.created_at ASC, r.id ASC LIMIT 100 OFFSET ${offset}`
          : await sql`SELECT r.*, p.nickname, p.car FROM runs r JOIN profiles p ON p.user_id = r.user_id WHERE r.stage_id = ${id} AND (${eid}::int IS NULL OR r.event_id = ${eid}::int)
                      ORDER BY r.time_ms ASC, r.created_at ASC, r.id ASC LIMIT 100 OFFSET ${offset}`;
        const total = Number((await sql`SELECT COUNT(*) AS n FROM runs WHERE stage_id = ${id} AND (${eid}::int IS NULL OR event_id = ${eid}::int)`)[0].n);
        const mine = user && !offset
          ? await sql`SELECT * FROM runs WHERE stage_id = ${id} AND user_id = ${user.id} AND (${eid}::int IS NULL OR event_id = ${eid}::int) ORDER BY created_at DESC, id DESC LIMIT 500` : [];
        const out = (r) => ({ time_ms: r.time_ms, diff_ms: r.diff_ms, avg_kmh: r.avg_kmh, jump: r.jump, date: r.created_at });
        return json({
          total,
          rows: rows.map((r, i) => ({ rank: offset + i + 1, nickname: r.nickname, car: r.car, me: !!user && r.user_id === user.id, ...out(r) })),
          mine: mine.map((r) => ({ max_kmh: r.max_kmh, ...out(r) })) // najveću brzinu vidi samo sam vozač
        });
      }
    }
    return fail(405, 'method');
  }

  // POST /api/runs — upis vremena
  if (parts[0] === 'runs' && method === 'POST') {
    if (!user) return fail(401, 'login');
    if (!(await myProfile())) return fail(403, 'profile');
    const sid = Number(body.stage_id);
    const st = (await sql`SELECT * FROM stages WHERE id = ${sid} AND status = 'approved'`)[0];
    if (!st) return fail(404, 'not_found');
    // staza koja se meri samo tokom trke: termin mora da traje sada, po satu servera, a krug da je odvezen u njemu
    let eventId = null;
    if (st.timing === 'events') {
      const ev = (await sql`SELECT * FROM stage_events WHERE stage_id = ${sid} AND starts_at <= NOW() AND ends_at >= NOW() LIMIT 1`)[0];
      const driven = body.driven_at != null ? new Date(body.driven_at) : new Date();
      if (!ev || isNaN(driven) || !isNow(ev, driven.getTime() + (driven > new Date() ? -60000 : 0))) return fail(403, 'locked');
      eventId = ev.id;
    }
    const time = Math.round(Number(body.time_ms));
    const maxKmh = Number(body.max_kmh) || null;
    // provera: nemoguće brza ili predugačka vožnja se ne upisuje
    if (!(time > 0) || time > 6 * 3600 * 1000) return fail(400, 'time');
    const avg = st.length_m / (time / 1000) * 3.6;
    if (avg > 250 || (maxKmh != null && (maxKmh > 300 || maxKmh < 0))) return fail(400, 'implausible');
    const recent = await sql`SELECT 1 FROM runs WHERE user_id = ${user.id} AND created_at > NOW() - INTERVAL '20 seconds'`;
    if (recent.length) return fail(429, 'too_fast');
    const tms = targetMs(st);
    const diff = tms != null ? Math.abs(time - tms) : null;
    await sql`INSERT INTO runs (stage_id, user_id, time_ms, diff_ms, avg_kmh, max_kmh, jump, event_id)
              VALUES (${sid}, ${user.id}, ${time}, ${diff}, ${Math.round(avg * 10) / 10}, ${maxKmh}, ${!!body.jump}, ${eventId})`;
    // mesto u tabeli posle upisa
    const order = st.kind === 'regularity' ? 'diff' : 'time';
    const best = order === 'diff'
      ? await sql`SELECT user_id, MIN(diff_ms) AS v FROM runs WHERE stage_id = ${sid} AND (${eventId}::int IS NULL OR event_id = ${eventId}::int) GROUP BY user_id`
      : await sql`SELECT user_id, MIN(time_ms) AS v FROM runs WHERE stage_id = ${sid} AND (${eventId}::int IS NULL OR event_id = ${eventId}::int) GROUP BY user_id`;
    const mine = best.find((b) => b.user_id === user.id);
    const rank = 1 + best.filter((b) => Number(b.v) < Number(mine.v)).length;
    const personalBest = order === 'diff' ? diff <= Number(mine.v) : time <= Number(mine.v);
    return json({ ok: true, rank, of: best.length, diff_ms: diff, target_ms: tms, personal_best: personalBest }, 201);
  }

  return fail(404, 'not_found');
}

/* ---------- Netlify funkcija ---------- */
export default async (req) => {
  try {
    const user = await getUser();
    return await handle(req, { db: getDatabase(), user, deleteIdentity: (id) => identityAdmin.deleteUser(id) });
  } catch (e) {
    console.error(e);
    return fail(500, 'server');
  }
};

export const config = { path: '/api/*' };
