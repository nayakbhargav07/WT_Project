const mysql = require('mysql2');

const con = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: '1234',
    database: 'BloodConnect1'
});

con.connect(function(err) {
    if (err) {
        console.log("Database connection failed:", err);
        return;
    }

    console.log("Connected to BloodConnect1 database successfully!");
});

module.exports = con;