import assert from 'node:assert/strict';
import test from 'node:test';
import { pool } from '../config/db.js';
import { registerSchema, validate } from '../utils/validation.js';
import { register } from '../controllers/identityController.js';
import { updateProfile } from '../controllers/providerController.js';

const registration = {
    email: 'coverage@example.test', password: 'Password123', role: 'provider',
    fullName: 'Proveedor de prueba', phone: '+56912345678',
};
const response = () => ({
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
});

test('provider registration rejects missing, partial and invalid coverage before the controller runs', () => {
    for (const coverage of [
        {},
        { coverage_region_code: 'RM' },
        { coverage_communes: ['Providencia'] },
        { coverage_region_code: '', coverage_communes: [] },
        { coverage_region_code: 'XX', coverage_communes: ['Providencia'] },
        { coverage_region_code: 'RM', coverage_communes: ['Arica'] },
    ]) {
        const res = response();
        let nextCalled = false;
        validate(registerSchema)({ body: { ...registration, ...coverage } }, res, () => { nextCalled = true; });
        assert.equal(res.statusCode, 400, JSON.stringify(coverage));
        assert.equal(nextCalled, false);
        assert.match(res.body.errors[0].field, /^coverage_/u);
    }
});

test('client registration still accepts an account without provider coverage', () => {
    assert.equal(registerSchema.safeParse({ ...registration, role: 'client' }).success, true);
});

test('provider registration stores canonical coverage in the user/profile transaction', async (t) => {
    const originalConnect = pool.connect;
    const originalSecret = process.env.JWT_SECRET;
    process.env.JWT_SECRET = 'coverage-test-secret-only-for-local-tests';
    const calls = [];
    let released = false;
    t.after(() => {
        pool.connect = originalConnect;
        if (originalSecret === undefined) delete process.env.JWT_SECRET;
        else process.env.JWT_SECRET = originalSecret;
    });
    pool.connect = async () => ({
        async query(sql, params) {
            calls.push({ sql: sql.replace(/\s+/gu, ' ').trim(), params });
            if (sql.includes('INSERT INTO users')) {
                return { rows: [{ id: 'provider-test', email: registration.email, role: 'provider', token_version: 0 }] };
            }
            return { rows: [] };
        },
        release() { released = true; },
    });
    const body = { ...registration, coverage_region_code: ' rm ', coverage_communes: [' providencia ', 'Providencia', 'Las Condes'] };
    assert.equal(registerSchema.safeParse(body).success, true);
    const res = response();
    await register({ body }, res, (error) => { throw error; });
    assert.equal(res.statusCode, 201);
    const profile = calls.find(({ sql }) => sql.includes('INSERT INTO provider_profiles'));
    assert.match(profile.sql, /coverage_region_code, coverage_region_name/u);
    assert.deepEqual(profile.params.slice(5), [
        'Region Metropolitana de Santiago: Providencia, Las Condes',
        '["Providencia","Las Condes"]', 'RM', 'Region Metropolitana de Santiago',
    ]);
    assert.equal(calls[0].sql, 'BEGIN');
    assert.equal(calls.at(-1).sql, 'COMMIT');
    assert.equal(released, true);
});

test('profile updates cannot erase previously configured coverage', async (t) => {
    const originalQuery = pool.query;
    const calls = [];
    t.after(() => { pool.query = originalQuery; });
    pool.query = async (sql) => {
        calls.push(sql);
        if (sql.includes('FROM verification_requirements')) return { rows: [] };
        if (sql.includes('FROM provider_profiles')) return { rows: [{ user_id: 'provider-test', kyc_documents: {} }] };
        throw new Error(`Unexpected SQL: ${sql}`);
    };
    const res = response();
    await updateProfile({
        user: { id: 'provider-test' }, body: {
            contact_email: registration.email, public_phone: registration.phone,
            coverage_region_code: '', coverage_communes: '[]',
        },
    }, res, (error) => { throw error; });
    assert.equal(res.statusCode, 400);
    assert.equal(calls.some((sql) => sql.includes('UPDATE provider_profiles')), false);
});
