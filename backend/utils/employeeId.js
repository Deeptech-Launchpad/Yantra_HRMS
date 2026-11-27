/**
 * Employee ID generation — shared helpers used by routes/employees.js
 * (manual Add Employee) and routes/registrations.js (Confirm Registration).
 *
 * Each company has its OWN id format. For this deployment:
 *
 *   Profimax →  20PM{NNNN}   (fixed prefix + 4-digit zero-padded seq)
 *               20PM0001, 20PM0002 …
 *
 * The next ID is computed by scanning existing rows that match the
 * company's regex, taking MAX(sequence) + 1. No year segment — the
 * counter runs all-time.
 *
 * Defaults to Profimax's format when no company is supplied.
 *
 * To add a new company, append an entry to GENERATORS below.
 */

const GENERATORS = {
  'Profimax': async (pool) => {
    // 20PM + 4-digit sequence, all-time counter (no year segment).
    // SUBSTRING FROM 5 skips "20PM" → just the sequence digits.
    const r = await pool.query(
      `SELECT COALESCE(MAX(CAST(SUBSTRING(employee_id FROM 5) AS INTEGER)), 0) + 1 AS next
         FROM employees
        WHERE employee_id ~ '^20PM[0-9]{4}$'`
    );
    return `20PM${String(r.rows[0].next).padStart(4, '0')}`;
  },
};

const DEFAULT_COMPANY = 'Profimax';
const COMPANIES = Object.keys(GENERATORS);

/* Settings -> Employee Information -> Policy -> Employee ID can replace the
 * built-in generators with a configured rule: prefix segments, a zero-padded
 * counter, suffix segments. The hard-coded generators remain the fallback, so
 * an organisation that never opens that screen keeps exactly what it had.
 *
 * The counter is claimed with UPDATE ... RETURNING inside the same statement
 * that reads it — two people adding an employee at once must not be handed
 * the same ID. */
async function nextIdFromRule(pool, ctx = {}) {
  const cfg = await pool.query(`SELECT employee_info_config AS c FROM settings LIMIT 1`).catch(() => ({ rows: [] }));
  if (!cfg.rows[0]?.c?.idGeneration?.enabled) return null;

  const r = await pool.query(
    `SELECT * FROM employee_id_rules WHERE is_active ORDER BY is_default DESC, name LIMIT 1`)
    .catch(() => ({ rows: [] }));
  const rule = r.rows[0];
  if (!rule) return null;

  const { renderRule } = require('../routes/employee-info-settings');
  // The combination the counter belongs to. With reuse off there is one
  // counter for the whole rule, so the key is empty.
  const combination = rule.reuse_per_combination
    ? renderRule({ ...rule, placeholder_digits: 1 }, '', ctx).replace(/\d+$/, '')
    : '';

  const claimed = await pool.query(
    `INSERT INTO employee_id_counters (rule_id, combination, next_number)
     VALUES ($1, $2, $3)
     ON CONFLICT (rule_id, combination)
     DO UPDATE SET next_number = employee_id_counters.next_number + 1, updated_at = NOW()
     RETURNING next_number`,
    [rule.id, combination, Math.max(0, rule.starting_number || 1)]);

  const id = renderRule(rule, claimed.rows[0].next_number, ctx);
  await pool.query(`UPDATE employee_id_rules SET last_generated_id = $1 WHERE id = $2`, [id, rule.id])
    .catch(() => {});
  return id;
}

async function nextIdForCompany(pool, company, ctx = {}) {
  const fromRule = await nextIdFromRule(pool, ctx).catch(() => null);
  if (fromRule) return fromRule;
  const gen = GENERATORS[(company || '').trim()] || GENERATORS[DEFAULT_COMPANY];
  return gen(pool);
}

module.exports = {
  COMPANIES,
  DEFAULT_COMPANY,
  nextIdForCompany,
  nextIdFromRule,
};
