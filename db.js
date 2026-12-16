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
        if ((value.startsWith('"') && value.endsWith('"')) ||
            (value.startsWith("'") && value.endsWith("'"))) {
            value = value.slice(1, -1);
        }
        if (process.env[key] === undefined) process.env[key] = value;
    }
}

function getSslConfig() {
    return process.env.MYSQL_SSL === 'true'
        ? { minVersion: 'TLSv1.2' }
        : undefined;
}
function getDatabaseConfig() {
    const connectionUrl = process.env.MYSQL_URL || process.env.DATABASE_URL;
    if (connectionUrl) {
        const parsed = new URL(connectionUrl);
        if (!['mysql:', 'mysql2:'].includes(parsed.protocol)) {
            throw new Error('MYSQL_URL/DATABASE_URL must use mysql://.');
        }
        return {
            host: parsed.hostname,
            port: Number(parsed.port || 3306),
            user: decodeURIComponent(parsed.username),
            password: decodeURIComponent(parsed.password),
            database: decodeURIComponent(parsed.pathname.replace(/^\//, '')),
            waitForConnections: true,
            connectionLimit: Number(process.env.DB_CONNECTION_LIMIT || 10),
            queueLimit: 0,
            ssl: getSslConfig(),
            multipleStatements: true
        };
    }

    const config = {
        host: process.env.MYSQLHOST || process.env.DB_HOST || '127.0.0.1',
        port: Number(process.env.MYSQLPORT || process.env.DB_PORT || 3306),
        user: process.env.MYSQLUSER || process.env.DB_USER || 'root',
        password: process.env.MYSQLPASSWORD ?? process.env.DB_PASSWORD ?? '',
        database: process.env.MYSQLDATABASE || process.env.DB_NAME || 'BloodConnect1',
        waitForConnections: true,
        connectionLimit: Number(process.env.DB_CONNECTION_LIMIT || 10),
        queueLimit: 0,
            ssl: getSslConfig(),
        multipleStatements: true
    };

    if (process.env.NODE_ENV === 'production' &&
        ((!process.env.MYSQLHOST && !process.env.DB_HOST) ||
         (!process.env.MYSQLUSER && !process.env.DB_USER) ||
         (!process.env.MYSQLDATABASE && !process.env.DB_NAME) ||
         (!(process.env.MYSQLPASSWORD || process.env.DB_PASSWORD)))) {
        throw new Error('Configure all MYSQL connection variables in the hosting service.');
    }

    return config;
}

module.exports = mysql.createPool(getDatabaseConfig());
