const { ApiError } = require('./http');
const { toDbDate } = require('./dates');
const { plain } = require('./sanitize');

/**
 * schema: { field: { type, required, max, min, values, nullable, raw } }
 * types: string | text | int | bool | enum | datetime | url | email | json
 * Unknown fields are dropped. `string` values are stripped of HTML.
 */
function validate(schema, { partial = false } = {}) {
  return (req, _res, next) => {
    const errors = {};
    const out = {};
    for (const [key, rule] of Object.entries(schema)) {
      let v = req.body ? req.body[key] : undefined;
      const absent = v === undefined;
      if (absent) {
        if (rule.required && !partial) errors[key] = 'Required';
        continue;
      }
      if (v === null || v === '') {
        if (rule.required) { errors[key] = 'Required'; continue; }
        out[key] = rule.type === 'bool' ? 0 : null;
        if (rule.type === 'int' && rule.default !== undefined) out[key] = rule.default;
        continue;
      }
      switch (rule.type) {
        case 'string': case 'text':
          v = rule.raw ? String(v) : plain(v);
          if (rule.max && v.length > rule.max) errors[key] = `Max ${rule.max} characters`;
          if (rule.required && !v) errors[key] = 'Required';
          out[key] = v; break;
        case 'int': {
          const n = Number(v);
          if (!Number.isInteger(n)) { errors[key] = 'Must be an integer'; break; }
          if (rule.min !== undefined && n < rule.min) errors[key] = `Min ${rule.min}`;
          if (rule.max !== undefined && n > rule.max) errors[key] = `Max ${rule.max}`;
          out[key] = n; break;
        }
        case 'bool': out[key] = v === true || v === 1 || v === '1' || v === 'true' ? 1 : 0; break;
        case 'enum':
          if (!rule.values.includes(v)) errors[key] = `Must be one of: ${rule.values.join(', ')}`; else out[key] = v; break;
        case 'datetime': {
          const d = toDbDate(v);
          if (d === undefined) errors[key] = 'Invalid date'; else out[key] = d; break;
        }
        case 'url': {
          v = String(v).trim();
          if (!/^(https?:\/\/|\/)[^\s]*$/i.test(v)) errors[key] = 'Must be an http(s) URL or site-relative path'; else out[key] = v.slice(0, rule.max || 500);
          break;
        }
        case 'email':
          v = String(v).trim().toLowerCase();
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) || v.length > 190) errors[key] = 'Invalid email'; else out[key] = v; break;
        case 'json': out[key] = typeof v === 'string' ? v : JSON.stringify(v); break;
        default: out[key] = v;
      }
    }
    if (Object.keys(errors).length) return next(new ApiError(422, 'Validation failed', errors));
    req.valid = out;
    next();
  };
}

const idParam = (req, _res, next) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) return next(new ApiError(400, 'Invalid id'));
  req.id = id;
  next();
};

module.exports = { validate, idParam };
