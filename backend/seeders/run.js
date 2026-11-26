const bcrypt = require('bcrypt');
const pool = require('../config/db');
const config = require('../config');
const D = require('./data');

(async () => {
  try {
    for (const p of D.PERMISSIONS) await pool.query('INSERT IGNORE INTO permissions (name, description) VALUES (?, ?)', [p, `Permission: ${p}`]);
    const [permRows] = await pool.query('SELECT id, name FROM permissions');
    const pid = Object.fromEntries(permRows.map((r) => [r.name, r.id]));

    for (const r of D.ROLES) {
      await pool.query('INSERT IGNORE INTO roles (name, slug) VALUES (?, ?)', [r.name, r.slug]);
      const [[role]] = await pool.query('SELECT id FROM roles WHERE slug = ?', [r.slug]);
      await pool.query('DELETE FROM role_permissions WHERE role_id = ?', [role.id]);
      for (const p of r.perms) await pool.query('INSERT INTO role_permissions (role_id, permission_id) VALUES (?, ?)', [role.id, pid[p]]);
    }

    let i = 0;
    for (const [slug, kn, en] of D.DISTRICTS) {
      await pool.query('INSERT IGNORE INTO districts (slug, name_kn, name_en, sort_order, meta_title) VALUES (?,?,?,?,?)', [slug, kn, en, ++i, `${en} News`]);
    }
    i = 0;
    for (const [slug, kn, en, home] of D.CATEGORIES) {
      await pool.query('INSERT IGNORE INTO categories (slug, name_kn, name_en, sort_order, show_on_home) VALUES (?,?,?,?,?)', [slug, kn, en, ++i, home]);
    }

    const [[navCount]] = await pool.query('SELECT COUNT(*) c FROM navigation_items');
    if (!navCount.c) {
      i = 0;
      for (const [type, target, kn, en] of D.NAV) {
        await pool.query('INSERT INTO navigation_items (label_kn, label_en, link_type, target_slug, sort_order) VALUES (?,?,?,?,?)', [kn, en, type, target, ++i]);
      }
    }

    if (await require('./navTree')(pool)) console.log('Menu: added Districts and Categories dropdowns.');

    i = 0;
    for (const [slug, kn, en] of D.PAGES) {
      await pool.query('INSERT IGNORE INTO pages (slug, sort_order) VALUES (?, ?)', [slug, ++i]);
      const [[pg]] = await pool.query('SELECT id FROM pages WHERE slug = ?', [slug]);
      await pool.query('INSERT IGNORE INTO page_translations (page_id, lang, title, content) VALUES (?,?,?,?)', [pg.id, 'kn', kn, `<p>${kn}</p>`]);
      await pool.query('INSERT IGNORE INTO page_translations (page_id, lang, title, content) VALUES (?,?,?,?)', [pg.id, 'en', en, `<p>${en}</p>`]);
    }

    for (const [k, v] of Object.entries(D.SETTINGS)) await pool.query('INSERT IGNORE INTO website_settings (setting_key, setting_value) VALUES (?,?)', [k, v]);
    for (const lang of ['kn', 'en']) {
      await pool.query('INSERT IGNORE INTO seo_settings (lang, meta_title, robots_txt) VALUES (?,?,?)', [lang, lang === 'kn' ? D.SETTINGS.site_name_kn : D.SETTINGS.site_name_en, 'User-agent: *\nDisallow: /admin\nAllow: /']);
    }

    if (!config.admin.email || !config.admin.password) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD in .env');
    if (config.admin.password.length < 10) throw new Error('ADMIN_PASSWORD must be at least 10 characters');
    const [[sa]] = await pool.query("SELECT id FROM roles WHERE slug='super_admin'");
    const [exist] = await pool.query('SELECT id FROM users WHERE email = ?', [config.admin.email]);
    if (!exist.length) {
      const hash = await bcrypt.hash(config.admin.password, 12);
      await pool.query('INSERT INTO users (role_id, name, email, password_hash) VALUES (?,?,?,?)', [sa.id, config.admin.name, config.admin.email, hash]);
      console.log(`Super Admin created: ${config.admin.email}`);
    } else console.log('Super Admin already exists, left unchanged.');
    console.log('Seeding complete.');
  } catch (e) {
    console.error('Seed failed:', e.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
})();
