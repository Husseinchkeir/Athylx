import express from "express";
import cors from "cors";
import bcrypt from "bcrypt";
import multer from "multer";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import db from "./config.js";

const app = express();

app.use(cors());
app.use(express.json());

const currentFile = fileURLToPath(import.meta.url);
const currentDirectory = path.dirname(currentFile);
const uploadsDirectory = path.join(currentDirectory, "uploads");

if (!fs.existsSync(uploadsDirectory)) {
    fs.mkdirSync(uploadsDirectory, { recursive: true });
}

app.use("/uploads", express.static(uploadsDirectory));

const storage = multer.diskStorage({
    destination: (req, file, callback) => {
        callback(null, uploadsDirectory);
    },
    filename: (req, file, callback) => {
        const extension = path.extname(file.originalname).toLowerCase();
        const uniqueName = Date.now() + "-" + Math.round(Math.random() * 1000000000) + extension;
        callback(null, uniqueName);
    }
});

const allowedImageTypes = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".gif": "image/gif",
    ".webp": "image/webp"
};

const upload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, callback) => {
        const extension = path.extname(file.originalname).toLowerCase();

        if (allowedImageTypes[extension] === file.mimetype) {
            return callback(null, true);
        }

        return callback(new Error("Only JPG, PNG, GIF, and WebP images are allowed"));
    }
});

function isValidImageFile(file) {
    try {
        const imageData = fs.readFileSync(file.path);
        const extension = path.extname(file.originalname).toLowerCase();

        if (extension === ".jpg" || extension === ".jpeg") {
            return imageData.length >= 3 && imageData[0] === 0xff &&
                imageData[1] === 0xd8 && imageData[2] === 0xff;
        }

        if (extension === ".png") {
            return imageData.length >= 8 && imageData.subarray(0, 8).equals(
                Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
            );
        }

        if (extension === ".gif") {
            const signature = imageData.subarray(0, 6).toString();
            return signature === "GIF87a" || signature === "GIF89a";
        }

        if (extension === ".webp") {
            return imageData.length >= 12 && imageData.subarray(0, 4).toString() === "RIFF" &&
                imageData.subarray(8, 12).toString() === "WEBP";
        }
    } catch {
        return false;
    }

    return false;
}

function removeUploadedImage(filename) {
    if (!filename || path.basename(filename) !== filename) {
        return;
    }

    const imagePath = path.join(uploadsDirectory, filename);

    fs.unlink(imagePath, (err) => {
        if (err && err.code !== "ENOENT") {
            console.log("Could not remove uploaded image:", err.message);
        }
    });
}

function sendUploadError(res, err) {
    if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({ message: "Image must be 5 MB or smaller" });
    }

    return res.status(400).json({
        message: err.message || "Could not upload image"
    });
}

// These values come from React's in-memory user state. They are user supplied
// and can be forged, so they are suitable only for this course demonstration.
function getRequestUser(req) {
    const id = Number(req.get("X-User-Id"));
    const role = req.get("X-User-Role");

    if (!Number.isSafeInteger(id) || id < 1 || (role !== "admin" && role !== "user")) {
        return null;
    }

    return { id, role };
}

function checkUser(req, res) {
    const user = getRequestUser(req);

    if (!user) {
        res.status(401).json({ message: "Please sign in first" });
        return null;
    }

    return user;
}

function checkAdmin(req, res) {
    const user = checkUser(req, res);

    if (user && user.role !== "admin") {
        res.status(403).json({ message: "Admin access is required" });
        return null;
    }

    return user;
}

app.get("/", (req, res) => {
    const q = "SELECT 1 AS connection_test";

    db.query(q, [], (err, data) => {
        if (err) {
            console.log("Database error:", err);
            return res.status(500).json({
                message: "Backend is running, but the database connection failed"
            });
        }

        return res.json({
            message: "Backend API is working!",
            database: "connected",
            test: data[0].connection_test
        });
    });
});

app.get("/sports", (req, res) => {
    const q = "SELECT id, name, category, description, image FROM sports";

    db.query(q, [], (err, data) => {
        if (err) {
            console.log("Database error:", err);
            return res.status(500).json({ message: "Database query failed" });
        }

        return res.json(data);
    });
});

app.get("/sports/:id", (req, res) => {
    const id = req.params.id;

    if (!/^[1-9][0-9]*$/.test(id)) {
        return res.status(400).json({ message: "Invalid sport ID" });
    }

    const q = "SELECT id, name, category, description, image FROM sports WHERE id = ?";

    db.query(q, [id], (err, data) => {
        if (err) {
            console.log("Database error:", err);
            return res.status(500).json({ message: "Database query failed" });
        }

        if (data.length === 0) {
            return res.status(404).json({ message: "Sport not found" });
        }

        return res.json(data[0]);
    });
});

app.post("/sports", (req, res) => {
    if (!checkAdmin(req, res)) return;
    upload.single("image")(req, res, (uploadErr) => {
        if (uploadErr) {
            return sendUploadError(res, uploadErr);
        }

        if (req.file && !isValidImageFile(req.file)) {
            removeUploadedImage(req.file.filename);
            return res.status(400).json({ message: "Uploaded file is not a valid image" });
        }

        const { name, category, description } = req.body || {};

        if (!name || typeof name !== "string" || !name.trim()) {
            removeUploadedImage(req.file?.filename);
            return res.status(400).json({ message: "Sport name is required" });
        }

        if ((category !== undefined && typeof category !== "string") ||
            (description !== undefined && typeof description !== "string")) {
            removeUploadedImage(req.file?.filename);
            return res.status(400).json({ message: "Category and description must be text" });
        }

        const cleanCategory = category && category.trim() ? category.trim() : null;
        const cleanDescription = description && description.trim() ? description.trim() : null;
        const image = req.file ? req.file.filename : null;
        const q = "INSERT INTO sports (name, category, description, image) VALUES (?, ?, ?, ?)";

        db.query(q, [name.trim(), cleanCategory, cleanDescription, image], (err, result) => {
            if (err) {
                removeUploadedImage(image);
                console.log("Database error:", err);
                return res.status(500).json({ message: "Could not create sport" });
            }

            return res.status(201).json({
                id: result.insertId,
                name: name.trim(),
                category: cleanCategory,
                description: cleanDescription,
                image
            });
        });
    });
});

app.put("/sports/:id", (req, res) => {
    if (!checkAdmin(req, res)) return;
    const id = req.params.id;

    if (!/^[1-9][0-9]*$/.test(id)) {
        return res.status(400).json({ message: "Invalid sport ID" });
    }

    upload.single("image")(req, res, (uploadErr) => {
        if (uploadErr) {
            return sendUploadError(res, uploadErr);
        }

        if (req.file && !isValidImageFile(req.file)) {
            removeUploadedImage(req.file.filename);
            return res.status(400).json({ message: "Uploaded file is not a valid image" });
        }

        const { name, category, description } = req.body || {};

        if (!name || typeof name !== "string" || !name.trim()) {
            removeUploadedImage(req.file?.filename);
            return res.status(400).json({ message: "Sport name is required" });
        }

        if ((category !== undefined && typeof category !== "string") ||
            (description !== undefined && typeof description !== "string")) {
            removeUploadedImage(req.file?.filename);
            return res.status(400).json({ message: "Category and description must be text" });
        }

        const cleanCategory = category && category.trim() ? category.trim() : null;
        const cleanDescription = description && description.trim() ? description.trim() : null;
        const newImage = req.file ? req.file.filename : null;
        const findSport = "SELECT image FROM sports WHERE id = ?";

        db.query(findSport, [id], (findErr, sportData) => {
            if (findErr) {
                removeUploadedImage(newImage);
                console.log("Database error:", findErr);
                return res.status(500).json({ message: "Could not update sport" });
            }

            if (sportData.length === 0) {
                removeUploadedImage(newImage);
                return res.status(404).json({ message: "Sport not found" });
            }

            const oldImage = sportData[0].image;
            const q = "UPDATE sports SET name = ?, category = ?, description = ?, " +
                "image = COALESCE(?, image) WHERE id = ?";

            db.query(q, [name.trim(), cleanCategory, cleanDescription, newImage, id], (err) => {
                if (err) {
                    removeUploadedImage(newImage);
                    console.log("Database error:", err);
                    return res.status(500).json({ message: "Could not update sport" });
                }

                if (newImage && oldImage && newImage !== oldImage) {
                    removeUploadedImage(oldImage);
                }

                return res.json({
                    message: "Sport updated successfully",
                    image: newImage || oldImage
                });
            });
        });
    });
});

app.delete("/sports/:id", (req, res) => {
    if (!checkAdmin(req, res)) return;
    const id = req.params.id;

    if (!/^[1-9][0-9]*$/.test(id)) {
        return res.status(400).json({ message: "Invalid sport ID" });
    }

    const findSport = "SELECT image FROM sports WHERE id = ?";

    db.query(findSport, [id], (findErr, sportData) => {
        if (findErr) {
            console.log("Database error:", findErr);
            return res.status(500).json({ message: "Could not delete sport" });
        }

        if (sportData.length === 0) {
            return res.status(404).json({ message: "Sport not found" });
        }

        const q = "DELETE FROM sports WHERE id = ?";

        db.query(q, [id], (err) => {
            if (err) {
                console.log("Database error:", err);
                return res.status(500).json({ message: "Could not delete sport" });
            }

            removeUploadedImage(sportData[0].image);
            return res.json({ message: "Sport deleted successfully" });
        });
    });
});

app.post("/register", (req, res) => {
    const { name, email, password } = req.body || {};

    if (!name || typeof name !== "string" || !name.trim() ||
        !email || typeof email !== "string" || !email.trim() ||
        !password || typeof password !== "string") {
        return res.status(400).json({ message: "Name, email, and password are required" });
    }

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (cleanName.length > 100 || cleanEmail.length > 100 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return res.status(400).json({ message: "Enter a valid name and email address" });
    }

    if (password.length < 8 || Buffer.byteLength(password, "utf8") > 72) {
        return res.status(400).json({
            message: "Password must be at least 8 characters and no more than 72 UTF-8 bytes"
        });
    }

    const findEmail = "SELECT id FROM users WHERE email = ?";

    db.query(findEmail, [cleanEmail], (err, data) => {
        if (err) {
            console.log("Database error:", err);
            return res.status(500).json({ message: "Could not register user" });
        }

        if (data.length > 0) {
            return res.status(409).json({ message: "Email is already registered" });
        }

        bcrypt.hash(password, 10, (hashErr, hashedPassword) => {
            if (hashErr) {
                console.log("Password hashing error:", hashErr);
                return res.status(500).json({ message: "Could not register user" });
            }

            const q = "INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, 'user')";

            db.query(q, [cleanName, cleanEmail, hashedPassword], (insertErr, result) => {
                if (insertErr) {
                    if (insertErr.code === "ER_DUP_ENTRY") {
                        return res.status(409).json({ message: "Email is already registered" });
                    }

                    console.log("Database error:", insertErr);
                    return res.status(500).json({ message: "Could not register user" });
                }

                return res.status(201).json({
                    message: "User registered successfully",
                    user: {
                        id: result.insertId,
                        name: cleanName,
                        email: cleanEmail,
                        role: "user"
                    }
                });
            });
        });
    });
});

app.post("/login", (req, res) => {
    const { email, password } = req.body || {};

    if (!email || typeof email !== "string" || !email.trim() ||
        !password || typeof password !== "string") {
        return res.status(400).json({ message: "Email and password are required" });
    }

    const cleanEmail = email.trim().toLowerCase();
    const q = "SELECT id, name, email, password, role FROM users WHERE email = ?";

    db.query(q, [cleanEmail], (err, data) => {
        if (err) {
            console.log("Database error:", err);
            return res.status(500).json({ message: "Login failed" });
        }

        if (data.length === 0) {
            return res.status(401).json({ message: "Invalid email or password" });
        }

        const user = data[0];

        bcrypt.compare(password, user.password, (compareErr, match) => {
            if (compareErr) {
                console.log("Password comparison error:", compareErr);
                return res.status(500).json({ message: "Login failed" });
            }

            if (!match) {
                return res.status(401).json({ message: "Invalid email or password" });
            }

            const safeUser = {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role
            };

            return res.json({
                message: "Login successful",
                user: safeUser
            });
        });
    });
});

app.get("/users", (req, res) => {
    const currentUser = checkAdmin(req, res);
    if (!currentUser) return;
    const q = "SELECT id, name, email, role FROM users";

    db.query(q, [], (err, data) => {
        if (err) {
            console.log("Database error:", err);
            return res.status(500).json({ message: "Could not get users" });
        }

        return res.json(data);
    });
});

app.get("/users/:id", (req, res) => {
    const currentUser = checkUser(req, res);
    if (!currentUser) return;
    const id = req.params.id;

    if (!/^[1-9][0-9]*$/.test(id) || !Number.isSafeInteger(Number(id))) {
        return res.status(400).json({ message: "Invalid user ID" });
    }

    if (Number(id) !== currentUser.id && currentUser.role !== "admin") {
        return res.status(403).json({ message: "You can only view your own profile" });
    }

    const q = "SELECT id, name, email, role FROM users WHERE id = ?";

    db.query(q, [id], (err, data) => {
        if (err) {
            console.log("Database error:", err);
            return res.status(500).json({ message: "Could not get user" });
        }

        if (data.length === 0) {
            return res.status(404).json({ message: "User not found" });
        }

        return res.json(data[0]);
    });
});

app.put("/users/:id", (req, res) => {
    const currentUser = checkUser(req, res);
    if (!currentUser) return;
    const id = req.params.id;
    const { name, email, password, role } = req.body || {};

    if (!/^[1-9][0-9]*$/.test(id) || !Number.isSafeInteger(Number(id))) {
        return res.status(400).json({ message: "Invalid user ID" });
    }

    const isAdmin = currentUser.role === "admin";

    if (Number(id) !== currentUser.id && !isAdmin) {
        return res.status(403).json({ message: "You can only update your own profile" });
    }

    if (role !== undefined && !isAdmin) {
        return res.status(403).json({ message: "Only admins can change user roles" });
    }

    if (name === undefined && email === undefined && password === undefined && role === undefined) {
        return res.status(400).json({ message: "Provide at least one field to update" });
    }

    if (name !== undefined &&
        (typeof name !== "string" || !name.trim() || name.trim().length > 100)) {
        return res.status(400).json({ message: "Name must be between 1 and 100 characters" });
    }

    if (email !== undefined &&
        (typeof email !== "string" || email.trim().length > 100 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))) {
        return res.status(400).json({ message: "Enter a valid email address" });
    }

    if (password !== undefined &&
        (typeof password !== "string" || password.length < 8 ||
        Buffer.byteLength(password, "utf8") > 72)) {
        return res.status(400).json({
            message: "Password must be at least 8 characters and no more than 72 UTF-8 bytes"
        });
    }

    if (role !== undefined && role !== "admin" && role !== "user") {
        return res.status(400).json({ message: "Role must be admin or user" });
    }

    const findUser = "SELECT id FROM users WHERE id = ?";

    db.query(findUser, [id], (findErr, userData) => {
        if (findErr) {
            console.log("Database error:", findErr);
            return res.status(500).json({ message: "Could not update user" });
        }

        if (userData.length === 0) {
            return res.status(404).json({ message: "User not found" });
        }

        const updateUser = (hashedPassword) => {
            const updates = [];
            const values = [];

            if (name !== undefined) {
                updates.push("name = ?");
                values.push(name.trim());
            }

            if (email !== undefined) {
                updates.push("email = ?");
                values.push(email.trim().toLowerCase());
            }

            if (hashedPassword !== null) {
                updates.push("password = ?");
                values.push(hashedPassword);
            }

            if (role !== undefined) {
                updates.push("role = ?");
                values.push(role);
            }

            values.push(id);
            const q = "UPDATE users SET " + updates.join(", ") + " WHERE id = ?";

            db.query(q, values, (err, result) => {
                if (err) {
                    if (err.code === "ER_DUP_ENTRY") {
                        return res.status(409).json({ message: "Email is already registered" });
                    }

                    console.log("Database error:", err);
                    return res.status(500).json({ message: "Could not update user" });
                }

                if (result.affectedRows === 0) {
                    return res.status(404).json({ message: "User not found" });
                }

                return res.json({ message: "User updated successfully" });
            });
        };

        if (password !== undefined) {
            bcrypt.hash(password, 10, (hashErr, hashedPassword) => {
                if (hashErr) {
                    console.log("Password hashing error:", hashErr);
                    return res.status(500).json({ message: "Could not update user" });
                }

                updateUser(hashedPassword);
            });
        } else {
            updateUser(null);
        }
    });
});

app.delete("/users/:id", (req, res) => {
    const currentUser = checkAdmin(req, res);
    if (!currentUser) return;
    const id = req.params.id;

    if (!/^[1-9][0-9]*$/.test(id) || !Number.isSafeInteger(Number(id))) {
        return res.status(400).json({ message: "Invalid user ID" });
    }

    if (Number(id) === currentUser.id) {
        return res.status(403).json({ message: "You cannot delete your current admin account" });
    }

    const q = "DELETE FROM users WHERE id = ?";

    db.query(q, [id], (err, result) => {
        if (err) {
            console.log("Database error:", err);
            return res.status(500).json({ message: "Could not delete user" });
        }

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: "User not found" });
        }

        return res.json({ message: "User deleted successfully" });
    });
});

app.get("/favorites", (req, res) => {
    const currentUser = checkUser(req, res);
    if (!currentUser) return;
    const q = "SELECT favorites.id, sports.id AS sport_id, sports.name, sports.category, sports.description " +
        "FROM favorites JOIN sports ON favorites.sport_id = sports.id " +
        "WHERE favorites.user_id = ?";

    db.query(q, [currentUser.id], (err, data) => {
        if (err) {
            console.log("Database error:", err);
            return res.status(500).json({ message: "Could not get favorites" });
        }

        return res.json(data);
    });
});

app.post("/favorites", (req, res) => {
    const currentUser = checkUser(req, res);
    if (!currentUser) return;
    const { sport_id } = req.body || {};

    if ((typeof sport_id !== "number" && typeof sport_id !== "string") ||
        !/^[1-9][0-9]*$/.test(String(sport_id)) ||
        !Number.isSafeInteger(Number(sport_id))) {
        return res.status(400).json({ message: "A valid sport_id is required" });
    }

    const findSport = "SELECT id FROM sports WHERE id = ?";

    db.query(findSport, [sport_id], (err, data) => {
        if (err) {
            console.log("Database error:", err);
            return res.status(500).json({ message: "Could not check sport" });
        }

        if (data.length === 0) {
            return res.status(404).json({ message: "Sport not found" });
        }

        const q = "INSERT INTO favorites (user_id, sport_id) VALUES (?, ?)";

        db.query(q, [currentUser.id, sport_id], (insertErr, result) => {
            if (insertErr) {
                if (insertErr.code === "ER_DUP_ENTRY") {
                    return res.status(409).json({ message: "Sport is already in favorites" });
                }

                console.log("Database error:", insertErr);
                return res.status(500).json({ message: "Could not add favorite" });
            }

            return res.status(201).json({
                id: result.insertId,
                user_id: currentUser.id,
                sport_id: Number(sport_id)
            });
        });
    });
});

app.delete("/favorites/:id", (req, res) => {
    const currentUser = checkUser(req, res);
    if (!currentUser) return;
    const id = req.params.id;

    if (!/^[1-9][0-9]*$/.test(id) || !Number.isSafeInteger(Number(id))) {
        return res.status(400).json({ message: "Invalid favorite ID" });
    }

    const q = "DELETE FROM favorites WHERE id = ? AND user_id = ?";

    db.query(q, [id, currentUser.id], (err, result) => {
        if (err) {
            console.log("Database error:", err);
            return res.status(500).json({ message: "Could not remove favorite" });
        }

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: "Favorite not found" });
        }

        return res.json({ message: "Favorite removed successfully" });
    });
});

app.get("/saved-matches", (req, res) => {
    const currentUser = checkUser(req, res);
    if (!currentUser) return;
    const q = "SELECT id, sport, match_name AS `match`, match_date AS `date`, " +
        "match_time AS `time`, tournament, source FROM saved_matches WHERE user_id = ?";

    db.query(q, [currentUser.id], (err, data) => {
        if (err) {
            console.log("Database error:", err);
            return res.status(500).json({ message: "Could not get saved matches" });
        }

        return res.json(data);
    });
});

app.post("/saved-matches", (req, res) => {
    const currentUser = checkUser(req, res);
    if (!currentUser) return;
    const { sport, match, date, time, tournament, source } = req.body || {};

    if (!sport || !match || !date || !time || !tournament || !source ||
        typeof sport !== "string" || typeof match !== "string" ||
        typeof date !== "string" || typeof time !== "string" ||
        typeof tournament !== "string" || typeof source !== "string") {
        return res.status(400).json({ message: "All match fields are required" });
    }

    const cleanMatch = {
        sport: sport.trim(),
        match: match.trim(),
        date: date.trim(),
        time: time.trim(),
        tournament: tournament.trim(),
        source: source.trim()
    };

    if (!cleanMatch.sport || !cleanMatch.match || !cleanMatch.date ||
        !cleanMatch.time || !cleanMatch.tournament || !cleanMatch.source ||
        cleanMatch.sport.length > 100 || cleanMatch.match.length > 255 ||
        cleanMatch.date.length > 50 || cleanMatch.time.length > 50 ||
        cleanMatch.tournament.length > 150 || cleanMatch.source.length > 500) {
        return res.status(400).json({ message: "Match fields are invalid or too long" });
    }

    const q = "INSERT INTO saved_matches " +
        "(user_id, sport, match_name, match_date, match_time, tournament, source) " +
        "VALUES (?, ?, ?, ?, ?, ?, ?)";

    db.query(q, [
        currentUser.id,
        cleanMatch.sport,
        cleanMatch.match,
        cleanMatch.date,
        cleanMatch.time,
        cleanMatch.tournament,
        cleanMatch.source
    ], (err, result) => {
        if (err) {
            if (err.code === "ER_DUP_ENTRY") {
                return res.status(409).json({ message: "Match is already saved" });
            }

            console.log("Database error:", err);
            return res.status(500).json({ message: "Could not save match" });
        }

        return res.status(201).json({
            id: result.insertId,
            user_id: currentUser.id,
            ...cleanMatch
        });
    });
});

app.delete("/saved-matches/:id", (req, res) => {
    const currentUser = checkUser(req, res);
    if (!currentUser) return;
    const id = req.params.id;

    if (!/^[1-9][0-9]*$/.test(id) || !Number.isSafeInteger(Number(id))) {
        return res.status(400).json({ message: "Invalid saved match ID" });
    }

    const q = "DELETE FROM saved_matches WHERE id = ? AND user_id = ?";

    db.query(q, [id, currentUser.id], (err, result) => {
        if (err) {
            console.log("Database error:", err);
            return res.status(500).json({ message: "Could not remove saved match" });
        }

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: "Saved match not found" });
        }

        return res.json({ message: "Saved match removed successfully" });
    });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
});
