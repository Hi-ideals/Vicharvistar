// Groups the flat default menu into dropdowns: "Districts" (every district) and "Categories".
// Idempotent: does nothing if the menu already has a group or any sub-item.
module.exports = async function ensureNavTree(pool) {
  const [[{ c }]] = await pool.query('SELECT COUNT(*) c FROM navigation_items WHERE parent_id IS NOT NULL');
  const [[grp]] = await pool.query("SELECT id FROM navigation_items WHERE parent_id IS NULL AND label_en IN ('Districts','Categories') LIMIT 1");
  if (c || grp) return false;

  const mkGroup = async (kn, en, order) => {
    const [r] = await pool.query("INSERT INTO navigation_items (label_kn, label_en, link_type, sort_order) VALUES (?,?, 'custom', ?)", [kn, en, order]);
    return r.insertId;
  };
  const [[{ m }]] = await pool.query('SELECT COALESCE(MAX(sort_order),0) m FROM navigation_items');
  const districtsId = await mkGroup('ಜಿಲ್ಲೆಗಳು', 'Districts', m + 1);
  const categoriesId = await mkGroup('ವಿಭಾಗಗಳು', 'Categories', m + 2);

  // Existing flat district / category items move under their group (Karnataka stays at top level).
  await pool.query("UPDATE navigation_items SET parent_id = ? WHERE parent_id IS NULL AND link_type = 'district'", [districtsId]);
  await pool.query("UPDATE navigation_items SET parent_id = ? WHERE parent_id IS NULL AND link_type = 'category' AND target_slug <> 'karnataka'", [categoriesId]);
  // Put the two groups right after the first three top-level items.
  await pool.query('UPDATE navigation_items SET sort_order = 4 WHERE id = ?', [districtsId]);
  await pool.query('UPDATE navigation_items SET sort_order = 5 WHERE id = ?', [categoriesId]);

  // Every remaining active district gets a sub-item too.
  const [have] = await pool.query("SELECT target_slug FROM navigation_items WHERE parent_id = ? AND link_type = 'district'", [districtsId]);
  const seen = new Set(have.map((h) => h.target_slug));
  const [ds] = await pool.query('SELECT slug, name_kn, name_en FROM districts WHERE is_active = 1 ORDER BY sort_order, id');
  let order = 100;
  for (const d of ds) {
    if (seen.has(d.slug)) continue;
    await pool.query("INSERT INTO navigation_items (parent_id, label_kn, label_en, link_type, target_slug, sort_order) VALUES (?,?,?, 'district', ?, ?)", [districtsId, d.name_kn, d.name_en, d.slug, ++order]);
  }
  return true;
};
