
import {
    randomBytes,
    createHash,
    scryptSync,
    timingSafeEqual
} from 'node:crypto';

import { db } from './database.js';

const COOKIE = 'spi_session';
const TTL = 12 * 60 * 60 * 1000;

// Error handling
const fail = (message, status = 400) => {
    throw Object.assign(new Error(message), { status });
};

// Token hashing
const hash = s =>
    createHash('sha256').update(s).digest('hex');

// Password hashing
const passwordHash = (
    p,
    s = randomBytes(16).toString('hex')
) => {
    return s + ':' + scryptSync(p, s, 64).toString('hex');
};

// Password verification
function matches(p, stored) {
    const [s, h] = stored.split(':');

    return timingSafeEqual(
        Buffer.from(h, 'hex'),
        scryptSync(p, s, 64)
    );
}

// Username validation
const username = v => {
    if (
        typeof v !== 'string' ||
        !/^[a-z0-9][a-z0-9_.-]{2,39}$/i.test(v.trim())
    ) {
        fail(
            'Username: 3–40 letters, digits, dots, dashes or underscores'
        );
    }

    return v.trim().toLowerCase();
};

// Password validation
const password = v => {
    if (
        typeof v !== 'string' ||
        v.length < 12 ||
        v.length > 128
    ) {
        fail('Password must contain 12–128 characters');
    }

    return v;
};

// Safe user response
const view = u => ({
    id: u.id,
    username: u.username,
    role: u.role,
    active: !!u.active
});

// Existing authentication audit records
function audit(u, action, detail = {}) {
    db.prepare(`
        INSERT INTO audit_events (
            entity_type,
            entity_id,
            event_type,
            details_json
        )
        VALUES (?, ?, ?, ?)
    `).run(
        'auth',
        u?.id ?? null,
        action,
        JSON.stringify(detail)
    );
}

export function registerAuthRoutes(app) {

    // ==========================================
    // DATABASE TABLES
    // ==========================================

    db.exec(`
        CREATE TABLE IF NOT EXISTS spi_users (
            id INTEGER PRIMARY KEY,
            username TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            role TEXT NOT NULL
                CHECK(role IN ('admin', 'user')),
            active INTEGER NOT NULL DEFAULT 1
                CHECK(active IN (0, 1)),
            created_at TEXT NOT NULL
                DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS spi_sessions (
            token_hash TEXT PRIMARY KEY,
            user_id INTEGER NOT NULL
                REFERENCES spi_users(id)
                ON DELETE CASCADE,
            expires_at INTEGER NOT NULL
        );

        CREATE INDEX IF NOT EXISTS spi_sessions_user
        ON spi_sessions(user_id);
    `);

    const count = () =>
        db.prepare(
            'SELECT COUNT(*) AS n FROM spi_users'
        ).get().n;

    // ==========================================
    // FIRST ADMINISTRATOR SETUP
    // ==========================================

    let setupToken =
        count() === 0
            ? randomBytes(24).toString('hex')
            : null;

    if (setupToken) {
        console.log(
            '\nSPI FIRST ADMIN SETUP CODE (keep private): ' +
            setupToken +
            '\n'
        );
    }

    const dummy = passwordHash(
        randomBytes(32).toString('hex')
    );

    // ==========================================
    // LOGIN ATTEMPT PROTECTION
    // ==========================================

    let attempts = [];

    function throttle() {
        const now = Date.now();

        attempts = attempts.filter(
            t => now - t < 60000
        );

        if (attempts.length >= 12) {
            fail(
                'Too many sign-in/setup attempts; retry in one minute',
                429
            );
        }

        attempts.push(now);
    }

    // ==========================================
    // DEVELOPMENT AND LAN ORIGINS
    // ==========================================

    const allowedOrigins = new Set([
        'http://127.0.0.1:5175',
        'http://localhost:5175',
        'http://127.0.0.1:4000',
        'http://localhost:4000'
    ]);

    // Secure LAN production configuration
    if (process.env.SPI_LAN === '1') {

        if (!process.env.SPI_LAN_IP) {
            throw new Error(
                'SPI_LAN_IP is required in LAN mode'
            );
        }

        allowedOrigins.clear();

        allowedOrigins.add(
            `https://${process.env.SPI_LAN_IP}:4000`
        );
    }

    // ==========================================
    // REQUEST SECURITY
    // ==========================================

    app.use('/api', (req, res, next) => {

        res.set('Cache-Control', 'no-store');

        if (
            process.env.SPI_LAN === '1' &&
            !req.secure
        ) {
            return res.status(403).json({
                error: 'HTTPS required in LAN mode'
            });
        }

        if (
            !['GET', 'HEAD', 'OPTIONS']
                .includes(req.method)
        ) {

            if (!allowedOrigins.has(req.get('Origin'))) {
                return res.status(403).json({
                    error: 'Untrusted request origin'
                });
            }

            if (!req.is('application/json')) {
                return res.status(415).json({
                    error: 'JSON required'
                });
            }
        }

        next();
    });

    // ==========================================
    // SESSION VALIDATION
    // ==========================================

    function session(req) {

        const m = (req.headers.cookie || '')
            .split(';')
            .map(s => s.trim())
            .find(s => s.startsWith(COOKIE + '='));

        const t = m?.slice(COOKIE.length + 1);

        if (!t || !/^[a-f0-9]{64}$/.test(t)) {
            return null;
        }

        return db.prepare(`
            SELECT u.*, s.token_hash
            FROM spi_sessions s
            JOIN spi_users u ON u.id = s.user_id
            WHERE s.token_hash = ?
              AND s.expires_at > ?
              AND u.active = 1
        `).get(
            hash(t),
            Date.now()
        ) || null;
    }

    // ==========================================
    // CREATE LOGIN SESSION
    // ==========================================

    function issue(req, res, u) {

        const token = randomBytes(32).toString('hex');

        db.prepare(`
            DELETE FROM spi_sessions
            WHERE expires_at <= ?
        `).run(Date.now());

        db.prepare(`
            INSERT INTO spi_sessions
            VALUES (?, ?, ?)
        `).run(
            hash(token),
            u.id,
            Date.now() + TTL
        );

        res.cookie(COOKIE, token, {
            secure: req.secure,
            httpOnly: true,
            sameSite: 'strict',
            path: '/',
            maxAge: TTL
        });

        res.json({
            user: view(u)
        });
    }

    // ==========================================
    // AUTHENTICATION STATUS
    // ==========================================

    app.get('/api/auth/status', (req, res) => {

        const u = session(req);

        res.json({
            needsSetup: count() === 0,
            user: u ? view(u) : null
        });
    });

    // ==========================================
    // CREATE FIRST ADMINISTRATOR
    // ==========================================

    app.post('/api/auth/setup', (req, res) => {

        throttle();

        const {
            code: rawCode,
            username: n,
            password: p
        } = req.body || {};

        const code =
            typeof rawCode === 'string'
                ? rawCode.trim()
                : '';

        if (!setupToken || count() !== 0) {
            fail('Setup is already complete', 409);
        }

        if (
            !timingSafeEqual(
                Buffer.from(hash(code), 'hex'),
                Buffer.from(hash(setupToken), 'hex')
            )
        ) {
            fail('Invalid setup code', 403);
        }

        const name = username(n);
        const stored = passwordHash(password(p));

        const u = db.transaction(() => {

            if (count() !== 0) {
                fail('Setup already complete', 409);
            }

            const id = db.prepare(`
                INSERT INTO spi_users (
                    username,
                    password_hash,
                    role
                )
                VALUES (?, ?, 'admin')
            `).run(
                name,
                stored
            ).lastInsertRowid;

            const user = db.prepare(`
                SELECT * FROM spi_users
                WHERE id = ?
            `).get(id);

            audit(user, 'admin_created');

            return user;

        }).immediate();

        setupToken = null;

        issue(req, res, u);
    });

    // ==========================================
    // USER LOGIN
    // ==========================================

    app.post('/api/auth/login', (req, res) => {

        throttle();

        const n =
            typeof req.body?.username === 'string'
                ? req.body.username.trim().toLowerCase()
                : '';

        const p = req.body?.password;

        if (
            typeof p !== 'string' ||
            p.length > 128
        ) {
            fail('Invalid credentials', 401);
        }

        const u = db.prepare(`
            SELECT * FROM spi_users
            WHERE username = ?
        `).get(n);

        if (
            !matches(p, u?.password_hash || dummy) ||
            !u?.active
        ) {
            fail(
                'Invalid credentials or access revoked',
                401
            );
        }

        const old = session(req);

        if (old) {
            db.prepare(`
                DELETE FROM spi_sessions
                WHERE token_hash = ?
            `).run(old.token_hash);
        }

        audit(u, 'login');

        issue(req, res, u);
    });

    // ==========================================
    // USER LOGOUT
    // ==========================================

    app.post('/api/auth/logout', (req, res) => {

        const u = session(req);

        if (u) {

            db.prepare(`
                DELETE FROM spi_sessions
                WHERE token_hash = ?
            `).run(u.token_hash);

            audit(u, 'logout');
        }

        res.clearCookie(COOKIE, {
            secure: req.secure,
            path: '/',
            httpOnly: true,
            sameSite: 'strict'
        }).json({
            ok: true
        });
    });

    // ==========================================
    // PROTECT BUSINESS API ROUTES
    // ==========================================

    app.use('/api', (req, res, next) => {

        const u = session(req);

        if (!u) {
            return res.status(401).json({
                error: 'Sign in required or session expired'
            });
        }

        req.spiUser = view(u);

        const adminOnly =
            /^\/(admin|backup|backups|company-settings|settings)(?:\/|$)/
                .test(req.path.toLowerCase());

        if (adminOnly && u.role !== 'admin') {
            return res.status(403).json({
                error: 'Administrator access required'
            });
        }

        next();
    });

    // ==========================================
    // GET AUTHORIZED USERS
    // ==========================================

    app.get('/api/admin/users', (_req, res) => {

        const users = db.prepare(`
            SELECT
                id,
                username,
                role,
                active,
                created_at
            FROM spi_users
            ORDER BY id
        `).all();

        res.json(users);
    });

    // ==========================================
    // AUTHORIZE NEW USER
    // ==========================================

    app.post('/api/admin/users', (req, res) => {

        const n = username(req.body?.username);
        const p = password(req.body?.password);

        const existing = db.prepare(`
            SELECT id FROM spi_users
            WHERE username = ?
        `).get(n);

        if (existing) {
            fail('Username already exists', 409);
        }

        const id = db.prepare(`
            INSERT INTO spi_users (
                username,
                password_hash,
                role
            )
            VALUES (?, ?, 'user')
        `).run(
            n,
            passwordHash(p)
        ).lastInsertRowid;

        audit(
            req.spiUser,
            'user_created',
            { userId: Number(id) }
        );

        res.json({
            ok: true
        });
    });

    // ==========================================
    // BLOCK, AUTHORIZE OR RESET USER PASSWORD
    // ==========================================

    app.put('/api/admin/users/:id', (req, res) => {

        const u = db.prepare(`
            SELECT * FROM spi_users
            WHERE id = ?
        `).get(Number(req.params.id));

        if (!u) {
            fail('User not found', 404);
        }

        if (u.role === 'admin') {
            fail(
                'Administrator cannot be modified here',
                403
            );
        }

        const body = req.body || {};

        db.transaction(() => {

            if (typeof body.active === 'boolean') {

                db.prepare(`
                    UPDATE spi_users
                    SET active = ?
                    WHERE id = ?
                `).run(
                    Number(body.active),
                    u.id
                );

            } else if (typeof body.password === 'string') {

                db.prepare(`
                    UPDATE spi_users
                    SET password_hash = ?
                    WHERE id = ?
                `).run(
                    passwordHash(password(body.password)),
                    u.id
                );

            } else {

                fail('Invalid change');
            }

            // Revoke existing sessions immediately
            db.prepare(`
                DELETE FROM spi_sessions
                WHERE user_id = ?
            `).run(u.id);

            const action =
                typeof body.active === 'boolean'
                    ? (
                        body.active
                            ? 'user_authorized'
                            : 'user_revoked'
                    )
                    : 'password_reset';

            audit(
                req.spiUser,
                action,
                { userId: u.id }
            );

        }).immediate();

        res.json({
            ok: true
        });
    });

    // ==========================================
    // EXISTING AUTHENTICATION ACTIVITY ENDPOINT
    // ==========================================

    app.get('/api/admin/activity', (_req, res) => {

        const records = db.prepare(`
            SELECT
                a.id,
                a.event_type,
                a.details_json,
                a.created_at,
                u.username
            FROM audit_events a
            LEFT JOIN spi_users u
                ON u.id = a.entity_id
            WHERE a.entity_type = 'auth'
            ORDER BY a.id DESC
            LIMIT 100
        `).all();

        res.json(records);
    });
}
