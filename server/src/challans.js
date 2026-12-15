
import { db, getSettings, financialYear } from './database.js';

const fields = [
    'date',
    'customer_name',
    'billing_address',
    'delivery_address',
    'customer_gstin',
    'contact_person',
    'contact_number',
    'po_number',
    'po_date',
    'invoice_number',
    'invoice_date',
    'purpose',
    'place_of_supply',
    'transporter',
    'vehicle_number',
    'lr_number',
    'eway_bill_number',
    'total_packages',
    'remarks'
];

// ==========================================
// ERROR HANDLING
// ==========================================

function fail(message, status = 400) {
    throw Object.assign(new Error(message), { status });
}

// ==========================================
// DATE VALIDATION
// ==========================================

function validDate(s) {
    return (
        /^\d{4}-\d{2}-\d{2}$/.test(s) &&
        !isNaN(Date.parse(s)) &&
        new Date(s).toISOString().slice(0, 10) === s
    );
}

// ==========================================
// RETRIEVE CHALLAN
// ==========================================

export function getChallan(id) {

    const row = db.prepare(
        'SELECT * FROM challans WHERE id=?'
    ).get(id);

    if (!row) {
        fail('Challan not found', 404);
    }

    return {
        ...row,

        version: db.prepare(`
            SELECT COALESCE(MAX(revision_number), 0) AS n
            FROM challan_revisions
            WHERE challan_id=?
        `).get(id).n,

        items: db.prepare(`
            SELECT *
            FROM challan_items
            WHERE challan_id=?
            ORDER BY line_number
        `).all(id)
    };
}

// ==========================================
// DUPLICATE SAVE PROTECTION TABLE
// ==========================================

db.exec(`
    CREATE TABLE IF NOT EXISTS save_requests (
        request_id TEXT PRIMARY KEY,
        challan_id INTEGER NOT NULL REFERENCES challans(id),
        payload TEXT NOT NULL
    )
`);

// ==========================================
// CHALLAN VALIDATION
// ==========================================

export function validateChallan(body, draft = false) {

    if (
        !body ||
        typeof body !== 'object' ||
        Array.isArray(body)
    ) {
        fail('Invalid challan details');
    }

    const data = {};

    for (const k of fields) {

        const v = body[k];

        if (
            v != null &&
            typeof v !== 'string' &&
            typeof v !== 'number'
        ) {
            fail('Invalid ' + k);
        }

        data[k] = String(v ?? '').trim();

        if (data[k].length > 4000) {
            fail(k + ' is too long');
        }
    }

    // Customer validation
    data.customer_id = body.customer_id ?? null;

    if (
        data.customer_id !== null &&
        (
            !Number.isSafeInteger(data.customer_id) ||
            !db.prepare(
                'SELECT id FROM customers WHERE id=?'
            ).get(data.customer_id)
        )
    ) {
        fail('Invalid customer selection');
    }

    // Challan date
    if (!validDate(data.date)) {
        fail('Enter a valid challan date');
    }

    // Purchase order and invoice dates
    for (const k of ['po_date', 'invoice_date']) {

        if (data[k] && !validDate(data[k])) {
            fail('Invalid ' + k);
        }
    }

    // Total packages
    if (data.total_packages !== '') {

        const n = Number(data.total_packages);

        if (!Number.isSafeInteger(n) || n < 0) {
            fail('Packages must be a non-negative whole number');
        }

        data.total_packages = n;

    } else {

        data.total_packages = null;
    }

    // GSTIN validation
    if (
        data.customer_gstin &&
        !/^[0-9]{2}[A-Z0-9]{13}$/i.test(data.customer_gstin)
    ) {
        fail('GSTIN must contain 15 valid characters');
    }

    data.customer_gstin =
        data.customer_gstin.toUpperCase();

    // Material rows
    if (
        !Array.isArray(body.items) ||
        body.items.length > 200
    ) {
        fail('Invalid material rows (maximum 200)');
    }

    const items = [];

    for (const row of body.items) {

        if (!row || typeof row !== 'object') {
            fail('Invalid material row');
        }

        const description =
            String(row.description ?? '').trim();

        const hsn =
            String(row.hsn ?? '').trim();

        const unit =
            String(row.unit ?? '').trim();

        // Ignore empty rows
        if (
            !description &&
            !hsn &&
            !String(row.qty ?? '').trim()
        ) {
            continue;
        }

        const qty = Number(row.qty);

        if (
            !description ||
            !unit ||
            !Number.isFinite(qty) ||
            qty <= 0
        ) {
            fail(
                'Each entered item requires description, positive quantity and unit'
            );
        }

        if (
            description.length > 4000 ||
            hsn.length > 20 ||
            unit.length > 30
        ) {
            fail('Material details too long');
        }

        // Product master validation
        const product_id = row.product_id ?? null;

        if (
            product_id !== null &&
            (
                !Number.isSafeInteger(product_id) ||
                !db.prepare(
                    'SELECT id FROM products WHERE id=?'
                ).get(product_id)
            )
        ) {
            fail('Invalid product selection');
        }

        items.push({
            description,
            hsn,
            qty,
            unit,
            product_id
        });
    }

    // Required fields for finalized challans
    // Dispatch purpose remains OPTIONAL
    if (
        !draft &&
        (
            !data.customer_name ||
            !data.billing_address ||
            !items.length
        )
    ) {
        fail(
            'Customer, billing address and at least one item are required'
        );
    }

    return {
        data,
        items
    };
}

// ==========================================
// SAVE CHALLAN TRANSACTION
// ==========================================

export const saveChallan = db.transaction((body) => {

    if (!body || typeof body !== 'object') {
        fail('Invalid request');
    }

    const {
        request_id,
        id,
        draft = false
    } = body;

    // ==========================================
    // DUPLICATE REQUEST PROTECTION
    // ==========================================

    if (
        typeof request_id !== 'string' ||
        !/^[\w-]{16,100}$/.test(request_id)
    ) {
        fail('Invalid request ID');
    }

    const payload = JSON.stringify(body);

    const prior = db.prepare(`
        SELECT *
        FROM save_requests
        WHERE request_id=?
    `).get(request_id);

    if (prior) {

        if (prior.payload !== payload) {
            fail('Request ID already used', 409);
        }

        return getChallan(prior.challan_id);
    }

    if (typeof draft !== 'boolean') {
        fail('Invalid draft flag');
    }

    const {
        data,
        items
    } = validateChallan(body, draft);

    // ==========================================
    // EXISTING CHALLAN VALIDATION
    // ==========================================

    let existing;

    if (id != null) {

        if (!Number.isSafeInteger(id) || id < 1) {
            fail('Invalid record ID');
        }

        existing = getChallan(id);

        if (existing.status !== 'draft') {
            fail(
                'Finalized challans cannot be changed in this version',
                409
            );
        }

        // NEW: MULTI-USER DRAFT PROTECTION
        // Prevent another computer from overwriting
        // a draft that has already been modified.

        if (
            !Number.isSafeInteger(body.version) ||
            body.version !== existing.version
        ) {
            fail(
                'Draft changed on another computer; reopen it and try again',
                409
            );
        }
    }

    // ==========================================
    // AUTOMATIC CHALLAN NUMBERING
    // ==========================================

    let number = null;
    let fy = null;
    let seq = null;

    if (!draft) {

        const s = getSettings();

        fy = financialYear(
            new Date(data.date + 'T12:00:00'),
            Number(s.financial_year_start_month || 4)
        );

        const start = Number(
            s.starting_challan_number || 1
        );

        if (!Number.isSafeInteger(start) || start < 1) {
            fail('Invalid starting number');
        }

        const last = db.prepare(`
            SELECT last_number
            FROM number_sequences
            WHERE financial_year=?
        `).get(fy)?.last_number ?? 0;

        const max = db.prepare(`
            SELECT MAX(serial_number) AS n
            FROM challans
            WHERE financial_year=?
        `).get(fy).n ?? 0;

        seq = Math.max(
            last + 1,
            max + 1,
            start
        );

        // Internal unique challan identifier.
        // The displayChallanNumber utility displays
        // numeric-only numbers in the application.

        number =
            `${s.prefix}/${fy}/${String(seq).padStart(4, '0')}`;

        if (number.length > 16) {
            fail('Challan number exceeds 16 characters');
        }

        db.prepare(`
            INSERT INTO number_sequences (
                financial_year,
                last_number
            )
            VALUES (?, ?)

            ON CONFLICT(financial_year)
            DO UPDATE SET
                last_number = excluded.last_number
        `).run(
            fy,
            seq
        );
    }

    // ==========================================
    // PREPARE CHALLAN RECORD
    // ==========================================

    const all = {
        ...data,
        challan_number: number,
        financial_year: fy,
        serial_number: seq,
        status: draft ? 'draft' : 'pending'
    };

    const keys = Object.keys(all);

    let recordId = id;

    // ==========================================
    // UPDATE EXISTING DRAFT
    // ==========================================

    if (existing) {

        // NEW: SAVE PREVIOUS DRAFT REVISION
        // Preserves the previous draft version
        // and increments its revision number.

        db.prepare(`
            INSERT INTO challan_revisions (
                challan_id,
                revision_number,
                snapshot_json,
                reason
            )
            VALUES (?, ?, ?, ?)
        `).run(
            existing.id,
            existing.version + 1,
            JSON.stringify(existing),
            'Draft updated'
        );

        // Update main challan record
        db.prepare(`
            UPDATE challans
            SET
                ${keys.map(k => k + '=@' + k).join(',')},
                updated_at = CURRENT_TIMESTAMP
            WHERE id=@id
        `).run({
            ...all,
            id
        });

        // Replace previous material rows
        db.prepare(`
            DELETE FROM challan_items
            WHERE challan_id=?
        `).run(id);

    } else {

        // ==========================================
        // CREATE NEW CHALLAN
        // ==========================================

        recordId = Number(
            db.prepare(`
                INSERT INTO challans (
                    ${keys.join(',')}
                )
                VALUES (
                    ${keys.map(k => '@' + k).join(',')}
                )
            `).run(all).lastInsertRowid
        );
    }

    // ==========================================
    // SAVE MATERIAL ITEMS
    // ==========================================

    const insert = db.prepare(`
        INSERT INTO challan_items (
            challan_id,
            line_number,
            description,
            hsn,
            qty,
            unit,
            product_id
        )
        VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    items.forEach((r, i) => {

        insert.run(
            recordId,
            i + 1,
            r.description,
            r.hsn,
            r.qty,
            r.unit,
            r.product_id
        );
    });

    // ==========================================
    // RECORD SUCCESSFUL SAVE REQUEST
    // ==========================================

    db.prepare(`
        INSERT INTO save_requests
        VALUES (?, ?, ?)
    `).run(
        request_id,
        recordId,
        payload
    );

    // Existing system audit record
    db.prepare(`
        INSERT INTO audit_events (
            entity_type,
            entity_id,
            event_type
        )
        VALUES (?, ?, ?)
    `).run(
        'challan',
        recordId,
        draft ? 'draft_saved' : 'finalized'
    );

    // Return latest saved record
    return getChallan(recordId);
});
