const mysql = require('mysql2');
const fs = require('fs');
const path = require('path');

const envFile = path.join(__dirname, '.env');
if (fs.existsSync(envFile)) {
    for (const rawLine of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith('#')) continue;
        const separator = line.indexOf('=');
        if (separator < 1) continue;
        const key = line.slice(0, separator).trim();
        let value = line.slice(separator + 1).trim();
        if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
        if (process.env[key] === undefined) process.env[key] = value;
    }
}

const databaseUrl = process.env.DATABASE_URL || '';
const isPostgres = /^postgres(ql)?:/i.test(databaseUrl);
function mysqlSsl() { return process.env.MYSQL_SSL === 'true' ? { minVersion: 'TLSv1.2' } : undefined; }

function makeMysqlPool() {
    const url = process.env.MYSQL_URL || (databaseUrl && !isPostgres ? databaseUrl : '');
    let config;
    if (url) {
        const parsed = new URL(url);
        if (!['mysql:', 'mysql2:'].includes(parsed.protocol)) throw new Error('MYSQL_URL/DATABASE_URL must use mysql://.');
        config = { host: parsed.hostname, port: Number(parsed.port || 3306), user: decodeURIComponent(parsed.username), password: decodeURIComponent(parsed.password), database: decodeURIComponent(parsed.pathname.replace(/^\//, '')) };
    } else {
        config = { host: process.env.MYSQLHOST || process.env.DB_HOST || '127.0.0.1', port: Number(process.env.MYSQLPORT || process.env.DB_PORT || 3306), user: process.env.MYSQLUSER || process.env.DB_USER || 'root', password: process.env.MYSQLPASSWORD ?? process.env.DB_PASSWORD ?? '', database: process.env.MYSQLDATABASE || process.env.DB_NAME || 'BloodConnect1' };
    }
    if (process.env.NODE_ENV === 'production' && !isPostgres && (!config.host || !config.user || !config.database || !config.password)) throw new Error('Set DATABASE_URL for Supabase, or configure all MYSQL connection variables.');
    return mysql.createPool({ ...config, waitForConnections: true, connectionLimit: Number(process.env.DB_CONNECTION_LIMIT || 10), queueLimit: 0, ssl: mysqlSsl(), multipleStatements: true });
}

if (!isPostgres) {
    const pool = makeMysqlPool();
    pool.isPostgres = false;
    pool.listTables = callback => pool.query('SHOW TABLES', callback);
    pool.initializeSchema = async () => pool.promise().query(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
    module.exports = pool;
} else {
    const { Pool } = require('pg');
    const pool = new Pool({ connectionString: databaseUrl, ssl: process.env.DATABASE_SSL === 'false' ? false : { rejectUnauthorized: false }, max: Number(process.env.DB_CONNECTION_LIMIT || 8) });
    const aliasNames = { totaldonors: 'totalDonors', totalunits: 'totalUnits', successfuldonations: 'successfulDonations', activerequests: 'activeRequests' };
    function mapRow(row) {
        const mapped = {};
        for (const [key, value] of Object.entries(row)) {
            const name = aliasNames[key] || key.split('_').map(part => part.charAt(0).toUpperCase() + part.slice(1)).join('_');
            mapped[name] = value;
        }
        return mapped;
    }
    const adapter = {
        isPostgres: true,
        query(sql, values, callback) {
            if (typeof values === 'function') { callback = values; values = []; }
            let index = 0;
            let statement = sql.replace(/\?/g, () => '$' + (++index)).replace(/\bCURDATE\(\)/gi, 'CURRENT_DATE').replace(/\bNOW\(\)/gi, 'CURRENT_TIMESTAMP');
            const insert = /^\s*INSERT\s+INTO\s+(BLOOD_DONOR|BLOOD_REQUEST|BLOOD_STOCK|DONATION)\b/i.exec(statement);
            if (insert) {
                const returning = { BLOOD_DONOR: 'registration_id', BLOOD_REQUEST: 'request_id', BLOOD_STOCK: 'stock_id', DONATION: 'donation_id' }[insert[1].toUpperCase()];
                statement += ' RETURNING ' + returning;
            }
            pool.query(statement, values || []).then(result => {
                if (/^\s*SELECT\b/i.test(statement)) callback(null, result.rows.map(mapRow));
                else if (insert) callback(null, { insertId: result.rows[0] ? Object.values(result.rows[0])[0] : undefined, affectedRows: result.rowCount });
                else callback(null, { affectedRows: result.rowCount });
            }).catch(callback);
        },
        listTables(callback) {
            adapter.query("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name", callback);
        },
        async initializeSchema() {
            const schema = fs.readFileSync(path.join(__dirname, 'schema.pg.sql'), 'utf8');
            for (const statement of schema.split(';').map(part => part.trim()).filter(Boolean)) await pool.query(statement);
        }
    };
    module.exports = adapter;
}
