const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const db = require("../db");
const {
  isGoogleAuthConfigured,
  getGoogleLoginURL,
  getGoogleUser,
} = require("../services/google.service");

const FRONTEND_LOGIN_REDIRECT =
  process.env.GOOGLE_AUTH_REDIRECT || "http://localhost:5173/login";

const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "24h";
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const signUserToken = (user) =>
  jwt.sign(
    { id: user.id, name: user.name, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );

// ------------------ SIGNUP (EMAIL + PASSWORD) ------------------
exports.signup = async (req, res) => {
  try {
    const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
    const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body.password === "string" ? req.body.password : "";

    if (!name || !email || !password) {
      return res.status(400).json({ error: "Name, email, and password are required" });
    }

    if (!EMAIL_REGEX.test(email)) {
      return res.status(400).json({ error: "Please provide a valid email address" });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: "Password must be at least 6 characters" });
    }

    const existing = await db.query(
      "SELECT id FROM users WHERE email = $1",
      [email]
    );

    if (existing.rows.length > 0) {
      return res.status(409).json({ error: "Email already registered" });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const result = await db.query(
      `INSERT INTO users (name, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, name, email`,
      [name, email, passwordHash]
    );

    const user = result.rows[0];
    const token = signUserToken(user);

    return res.status(201).json({ token, user });
  } catch (error) {
    console.error("Signup Error:", error.message);
    return res.status(500).json({ error: "Internal server error" });
  }
};

// ------------------ LOGIN (EMAIL + PASSWORD) ------------------
exports.login = async (req, res) => {
  try {
    const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body.password === "string" ? req.body.password : "";

    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    const result = await db.query(
      "SELECT * FROM users WHERE email = $1",
      [email]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const user = result.rows[0];

    if (user.password_hash === "google_oauth_user") {
      return res.status(400).json({ error: "This account uses Google Sign-In. Please continue with Google." });
    }

    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const token = signUserToken(user);

    return res.json({
      token,
      user: { id: user.id, name: user.name, email: user.email },
    });
  } catch (error) {
    console.error("Login Error:", error.message);
    return res.status(500).json({ error: "Internal server error" });
  }
};

// ------------------ GOOGLE LOGIN (REDIRECT TO GOOGLE) ------------------
exports.googleLogin = (req, res) => {
  try {
    if (!isGoogleAuthConfigured()) {
      return res.redirect(
        `${FRONTEND_LOGIN_REDIRECT}?authError=${encodeURIComponent(
          "Google OAuth is not configured yet. Add GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET to backend/.env (or use 1-Click Demo)."
        )}`
      );
    }
    const url = getGoogleLoginURL();
    return res.redirect(url);
  } catch (err) {
    console.error("Google Login Redirect Error:", err.message);
    return res.redirect(
      `${FRONTEND_LOGIN_REDIRECT}?authError=${encodeURIComponent("Google Login failed.")}`
    );
  }
};

// ------------------ GOOGLE CALLBACK (GOOGLE -> BACKEND -> FRONTEND) ------------------
exports.googleCallback = async (req, res) => {
  try {
    const code = req.query.code;
    if (!code) {
      return res.status(400).send("Missing OAuth authorization code");
    }

    const googleUser = await getGoogleUser(code);
    const email = googleUser.email.trim().toLowerCase();

    let user;
    try {
      const existing = await db.query(
        "SELECT id, name, email FROM users WHERE email = $1",
        [email]
      );

      if (existing.rows.length === 0) {
        const insert = await db.query(
          `INSERT INTO users (name, email, password_hash)
           VALUES ($1, $2, $3)
           RETURNING id, name, email`,
          [googleUser.name, email, "google_oauth_user"]
        );
        user = insert.rows[0];
      } else {
        user = existing.rows[0];
      }
    } catch (dbErr) {
      console.warn("[Auth] Google callback DB fallback (Postgres offline):", dbErr.message);
      let hash = 0;
      for (let i = 0; i < email.length; i++) {
        hash = (hash * 31 + email.charCodeAt(i)) | 0;
      }
      user = { id: Math.abs(hash) % 900000 + 10000, name: googleUser.name, email };
    }

    const token = signUserToken(user);

    return res.redirect(
      `${FRONTEND_LOGIN_REDIRECT}?token=${encodeURIComponent(
        token
      )}&name=${encodeURIComponent(user.name)}&email=${encodeURIComponent(
        user.email
      )}`
    );
  } catch (error) {
    console.error("Google Callback Error:", error.message);
    return res.status(500).send("Google Authentication Failed");
  }
};

// ------------------ DEMO LOGIN (1-CLICK RECRUITER / GUEST SANDBOX) ------------------
exports.demoLogin = async (req, res) => {
  try {
    const demoEmail = "demo@studentaihub.dev";
    let user = { id: 999999, name: "Demo Student", email: demoEmail };

    try {
      const existing = await db.query(
        "SELECT id, name, email FROM users WHERE email = $1",
        [demoEmail]
      );
      if (existing.rows.length > 0) {
        user = existing.rows[0];
      } else {
        const hash = await bcrypt.hash("demo_sandbox_password", 10);
        const inserted = await db.query(
          `INSERT INTO users (name, email, password_hash)
           VALUES ($1, $2, $3)
           RETURNING id, name, email`,
          ["Demo Student", demoEmail, hash]
        );
        user = inserted.rows[0];
      }
    } catch (dbErr) {
      // Fallback to virtual demo user if Postgres is not running locally
      console.warn("[Auth] Demo login using in-memory sandbox user:", dbErr.message);
    }

    const token = signUserToken(user);
    return res.status(200).json({ token, user, isDemo: true });
  } catch (error) {
    console.error("Demo Login Error:", error.message);
    return res.status(500).json({ error: "Demo login failed" });
  }
};

// ------------------ ME (VERIFY JWT) ------------------
exports.me = async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const token = authHeader.slice(7).trim();
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    return res.json({ user: decoded });
  } catch (error) {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
};
