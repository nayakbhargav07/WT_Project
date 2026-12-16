const express = require('express');
const fs = require('fs');
const path = require('path');
const con = require('./db');
const bcrypt = require('bcryptjs');

const app = express();

const allowedOrigins = (process.env.CORS_ORIGIN ||
    'https://nayakbhargav07.github.io,http://localhost:3000,http://127.0.0.1:3000')
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean);

app.use(function(req, res, next) {
    const origin = req.headers.origin;
    if (origin && allowedOrigins.includes(origin)) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    }
    if (req.method === 'OPTIONS') {
        return res.sendStatus(204);
    }
    next();
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve HTML, CSS and JavaScript files
app.use(express.static(path.join(__dirname, 'public')));


// SIGN UP API
app.post('/api/signup', async function(req, res) {

    const { name, phone, password } = req.body;

    if (!name || !phone || !password) {
        return res.status(400).json({
            message: "Please fill all fields"
        });
    }

    try {

        const hashedPassword = await bcrypt.hash(password, 10);

        const sql = `
            INSERT INTO LOGIN_DETAILS (Phone_No, Name, Password)
            VALUES (?, ?, ?)
        `;

        con.query(sql, [phone, name, hashedPassword], function(err, result) {

            if (err) {

                if (err.code === 'ER_DUP_ENTRY') {
                    return res.status(409).json({
                        message: "Phone number already registered"
                    });
                }

                return res.status(500).json({
                    message: "Signup failed: " + err.message
                });
            }

            res.json({
                message: "Account created successfully!"
            });

        });

    } catch (error) {

        res.status(500).json({
            message: "Something went wrong"
        });

    }

});


// LOGIN API
app.post('/api/login', function(req, res) {

    const { phone, password } = req.body;

    if (!phone || !password) {
        return res.status(400).json({
            message: "Please enter phone number and password"
        });
    }

    const sql = `
        SELECT Phone_No, Name, Password
        FROM LOGIN_DETAILS
        WHERE Phone_No = ?
    `;

    con.query(sql, [phone], async function(err, results) {

        if (err) {
            return res.status(500).json({
                message: "Database error"
            });
        }

        if (results.length === 0) {
            return res.status(401).json({
                message: "Phone number not registered"
            });
        }

        const user = results[0];

        const passwordMatch = await bcrypt.compare(
            password,
            user.Password
        );

        if (!passwordMatch) {
            return res.status(401).json({
                message: "Incorrect password"
            });
        }

        res.json({
            message: "Login successful",
            name: user.Name,
            phone: user.Phone_No
        });

    });

});


// GET USER PROFILE
app.get('/api/profile/:phone', function(req, res) {

    const phone = req.params.phone;

    const sql = `
        SELECT Name, Phone_No
        FROM LOGIN_DETAILS
        WHERE Phone_No = ?
    `;

    con.query(sql, [phone], function(err, results) {

        if (err) {
            return res.status(500).json({
                message: "Database error"
            });
        }

        if (results.length === 0) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        res.json(results[0]);

    });

});


// DASHBOARD DATA API
app.get('/api/dashboard', function(req, res) {

    const donorSQL = `
        SELECT COUNT(*) AS totalDonors
        FROM BLOOD_DONOR
    `;

    const stockSQL = `
        SELECT COALESCE(SUM(Units), 0) AS totalUnits
        FROM BLOOD_STOCK
    `;

    const donationSQL = `
        SELECT COUNT(*) AS successfulDonations
        FROM DONATION
        WHERE Status = 'Successful'
    `;

    const requestSQL = `
        SELECT COUNT(*) AS activeRequests
        FROM BLOOD_REQUEST
        WHERE Status IN ('Pending', 'Accepted')
    `;

    const bloodGroupSQL = `
        SELECT Blood_Group, SUM(Units) AS Units
        FROM BLOOD_STOCK
        GROUP BY Blood_Group
    `;

    con.query(donorSQL, function(err, donors) {

        if (err) {
            return res.status(500).json({ message: err.message });
        }

        con.query(stockSQL, function(err, stock) {

            if (err) {
                return res.status(500).json({ message: err.message });
            }

            con.query(donationSQL, function(err, donations) {

                if (err) {
                    return res.status(500).json({ message: err.message });
                }

                con.query(requestSQL, function(err, requests) {

                    if (err) {
                        return res.status(500).json({ message: err.message });
                    }

                    con.query(bloodGroupSQL, function(err, bloodGroups) {

                        if (err) {
                            return res.status(500).json({ message: err.message });
                        }

                        res.json({
                            totalDonors: donors[0].totalDonors,
                            totalUnits: stock[0].totalUnits,
                            successfulDonations: donations[0].successfulDonations,
                            activeRequests: requests[0].activeRequests,
                            bloodGroups: bloodGroups
                        });

                    });

                });

            });

        });

    });

});


// SUBMIT BLOOD REQUEST
app.post('/api/request', function(req, res) {

    const { patientName, contact, bloodGroup, location } = req.body;

    const sql = `
        INSERT INTO BLOOD_REQUEST
        (Patient_Name, Contact, Blood_Group, Location, Request_Date, Status)
        VALUES (?, ?, ?, ?, NOW(), 'Pending')
    `;

    con.query(sql, [patientName, contact, bloodGroup, location], function(err, result) {

        if (err) {
            return res.status(500).json({ message: err.message });
        }

        res.json({
            message: "Blood request submitted successfully!",
            requestID: result.insertId
        });

    });

});


// DISPLAY BLOOD REQUESTS
app.get('/api/requests', function(req, res) {

    const sql = `
        SELECT Request_ID, Patient_Name, Contact, Blood_Group, Location,
               Status, Accepted_Donor_ID
        FROM BLOOD_REQUEST
        ORDER BY Request_ID DESC
    `;

    con.query(sql, function(err, results) {

        if (err) {
            return res.status(500).json({ message: err.message });
        }

        res.json(results);

    });

});


// DISPLAY BLOOD STOCK FROM MYSQL
app.get('/api/bloodstock', function(req, res) {

    const sql = `
        SELECT Stock_ID, Blood_Group, Units, Last_Updated
        FROM BLOOD_STOCK
        ORDER BY Stock_ID
    `;

    con.query(sql, function(err, results) {

        if (err) {
            return res.status(500).json({ message: err.message });
        }

        res.json(results);

    });

});


// REGISTER BLOOD DONOR
app.post('/api/donor', function(req, res) {

    const { name, contact, bloodGroup, location } = req.body;

    // Check whether contact is already registered
    const checkSQL = `
        SELECT Registration_ID
        FROM BLOOD_DONOR
        WHERE Contact = ?
    `;

    con.query(checkSQL, [contact], function(err, results) {

        if (err) {
            return res.status(500).json({ message: err.message });
        }

        if (results.length > 0) {
            return res.status(409).json({
                message: "This contact number is already registered as a donor."
            });
        }

        // Generate registration ID and insert donor
        const insertSQL = "INSERT INTO BLOOD_DONOR (Name, Contact, Blood_Group, Location, Registration_Date) VALUES (?, ?, ?, ?, CURDATE())";

        con.query(
            insertSQL,
            [name, contact, bloodGroup, location],
            function(err, result) {

                if (err) {
                    return res.status(500).json({ message: err.message });
                }

                res.json({
                    message: "Donor registered successfully!",
                    registrationID: result.insertId
                });

            }
        );

    });

});


// SEARCH REGISTERED BLOOD DONORS
app.get('/api/donors', function(req, res) {

    const bloodGroup = req.query.bloodGroup;
    const location = req.query.location;

    let sql = `
        SELECT Registration_ID, Name, Contact,
               Blood_Group, Location, Registration_Date
        FROM BLOOD_DONOR
        WHERE 1 = 1
    `;

    let values = [];

    if (bloodGroup) {
        sql += ` AND Blood_Group = ?`;
        values.push(bloodGroup);
    }

    if (location) {
        sql += ` AND Location LIKE ?`;
        values.push('%' + location + '%');
    }

    sql += ` ORDER BY Registration_ID DESC`;

    con.query(sql, values, function(err, results) {

        if (err) {
            return res.status(500).json({ message: err.message });
        }

        res.json(results);

    });

});


// GET REGISTERED DONOR COUNTS BY BLOOD GROUP
app.get('/api/donor-counts', function(req, res) {

    const sql = `
        SELECT Blood_Group, COUNT(*) AS Donor_Count
        FROM BLOOD_DONOR
        GROUP BY Blood_Group
    `;

    con.query(sql, function(err, results) {

        if (err) {
            return res.status(500).json({
                message: "Unable to fetch donor counts"
            });
        }

        res.json(results);

    });

});


// DONOR ACCEPTS A BLOOD REQUEST
app.post('/api/accept-request', function(req, res) {

    const { requestId, donorContact } = req.body;

    if (!requestId || !donorContact) {
        return res.status(400).json({
            message: "Request ID and donor contact are required."
        });
    }

    // Check whether donor is registered
    const donorSQL = `
        SELECT Registration_ID, Blood_Group
        FROM BLOOD_DONOR
        WHERE Contact = ?
    `;

    con.query(donorSQL, [donorContact], function(err, donors) {

        if (err) {
            return res.status(500).json(err);
        }

        if (donors.length === 0) {
            return res.status(404).json({
                message: "Registered donor not found."
            });
        }

        const donor = donors[0];

        // Check the blood request
        const requestSQL = `
            SELECT Blood_Group, Status
            FROM BLOOD_REQUEST
            WHERE Request_ID = ?
        `;

        con.query(requestSQL, [requestId], function(err, requests) {

            if (err) {
                return res.status(500).json(err);
            }

            if (requests.length === 0) {
                return res.status(404).json({
                    message: "Blood request not found."
                });
            }

            const bloodRequest = requests[0];

            // Check matching blood groups
            if (donor.Blood_Group !== bloodRequest.Blood_Group) {
                return res.status(400).json({
                    message: "Your blood group does not match this request."
                });
            }

            if (bloodRequest.Status !== "Pending") {
                return res.status(400).json({
                    message: "This request has already been accepted or completed."
                });
            }

            // Accept the request
            const updateSQL = `
                UPDATE BLOOD_REQUEST
                SET Status = 'Accepted',
                    Accepted_Donor_ID = ?
                WHERE Request_ID = ?
                AND Status = 'Pending'
            `;

            con.query(
                updateSQL,
                [String(donor.Registration_ID), requestId],
                function(err, result) {

                    if (err) {
                        return res.status(500).json(err);
                    }

                    if (result.affectedRows === 0) {
                        return res.status(409).json({
                            message: "This request is no longer available."
                        });
                    }

                    res.json({
                        message: "Blood request accepted successfully!"
                    });

                }
            );

        });

    });

});


// RECEIVER CONFIRMS SUCCESSFUL DONATION
app.post('/api/confirm-donation', function(req, res) {

    const { requestId, receiverContact } = req.body;

    if (!requestId || !receiverContact) {
        return res.status(400).json({
            message: "Request ID and receiver contact are required."
        });
    }

    const updateSQL = `
        UPDATE BLOOD_REQUEST
        SET Status = 'Completed'
        WHERE Request_ID = ?
        AND Contact = ?
        AND Status = 'Accepted'
        AND Accepted_Donor_ID IS NOT NULL
    `;

    con.query(updateSQL, [requestId, receiverContact], function(err, result) {

        if (err) {
            return res.status(500).json(err);
        }

        if (result.affectedRows === 0) {
            return res.status(400).json({
                message: "Request not found, not accepted, or already completed."
            });
        }

        const selectSQL = `
            SELECT Accepted_Donor_ID
            FROM BLOOD_REQUEST
            WHERE Request_ID = ?
        `;

        con.query(selectSQL, [requestId], function(err, rows) {

            if (err) {
                return res.status(500).json(err);
            }

            const donorId = rows[0].Accepted_Donor_ID;

            const insertSQL = `
                INSERT INTO DONATION
                (Registration_ID, Request_ID, Donation_Date, Units, Status)
                VALUES (?, ?, CURDATE(), 1, 'Successful')
            `;

            con.query(insertSQL, [donorId, requestId], function(err) {

                if (err) {

                    con.query(
                        `UPDATE BLOOD_REQUEST
                         SET Status = 'Accepted'
                         WHERE Request_ID = ? AND Status = 'Completed'`,
                        [requestId]
                    );

                    return res.status(500).json({
                        message: "Unable to record donation."
                    });
                }

                res.json({
                    message: "Donation successfully confirmed!"
                });

            });

        });

    });

});


// TEST DATABASE
app.get('/api/test-db', function(req, res) {

    con.query('SHOW TABLES', function(err, results) {

        if (err) {
            return res.status(500).send(err.message);
        }

        res.json({
            message: "BloodConnect1 connected successfully!",
            tables: results
        });

    });

});


// DATABASE HEALTH CHECK
app.get('/api/health', function(req, res) {
    con.query('SELECT 1 AS databaseConnected', function(err) {
        if (err) {
            return res.status(503).json({ status: 'error', message: 'Database unavailable' });
        }
        res.json({ status: 'ok', database: 'connected' });
    });
});

// START SERVER AFTER THE SCHEMA IS READY
async function startServer() {
    try {
        const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
        await con.promise().query(schema);
        const port = Number(process.env.PORT || 3000);
        app.listen(port, '0.0.0.0', function() {
            console.log('BloodConnect server listening on port ' + port);
        });
    } catch (error) {
        console.error('Unable to start BloodConnect. Check the database settings and schema permissions.');
        console.error(error.message);
        process.exit(1);
    }
}

startServer();
