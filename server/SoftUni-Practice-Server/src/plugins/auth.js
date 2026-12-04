const crypto = require('crypto');
const { promisify } = require('util');
const { ConflictError, CredentialError, RequestError } = require('../common/errors');

const scrypt = promisify(crypto.scrypt);
const LEGACY_PASSWORD_SECRET = 'This is not a production server';
const SCRYPT_VERSION = '1';
const SCRYPT_COST = 1 << 15;
const SCRYPT_BLOCK_SIZE = 8;
const SCRYPT_PARALLELIZATION = 1;
const SCRYPT_KEY_LENGTH = 64;
const SCRYPT_SALT_LENGTH = 16;
const SCRYPT_MAX_MEMORY = 64 * 1024 * 1024;
const LEGACY_PASSWORD_HASH_PATTERN = /^[a-f0-9]{64}$/i;

function initPlugin(settings) {
    const identity = settings.identity;

    return function decorateContext(context, request) {
        let authenticatedSession;
        context.auth = {
            register,
            login,
            logout
        };

        const userToken = request.headers['x-authorization'];
        if (userToken !== undefined) {
            let user;
            const session = findSessionByToken(userToken);
            if (session !== undefined) {
                const userData = context.protectedStorage.get('users', session.userId);
                if (userData !== undefined) {
                    console.log('Authorized as ' + userData[identity]);
                    user = userData;
                    authenticatedSession = session;
                }
            }
            if (user !== undefined) {
                context.user = user;
            } else {
                throw new CredentialError('Invalid access token');
            }
        }

        async function register(body) {
            if (!body || typeof body !== 'object' || Array.isArray(body)) {
                throw new RequestError('Invalid registration data');
            }

            const allowedFields = [identity, 'password', 'phone', 'showContactInfo'];
            if (Object.keys(body).some(field => !allowedFields.includes(field))) {
                throw new RequestError('Unexpected registration field');
            }

            const identityValue = typeof body[identity] === 'string' ? body[identity].trim() : '';
            const password = body.password;
            if (
                !identityValue ||
                (identity === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identityValue)) ||
                typeof password !== 'string' ||
                password.length === 0
            ) {
                throw new RequestError('Missing fields');
            }

            if (
                body.showContactInfo !== undefined &&
                typeof body.showContactInfo !== 'boolean'
            ) {
                throw new RequestError('showContactInfo must be a boolean');
            }

            if (
                body.phone !== undefined &&
                body.phone !== null &&
                typeof body.phone !== 'string'
            ) {
                throw new RequestError('Invalid phone number');
            }

            const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
            if (phone && !isValidPhone(phone)) {
                throw new RequestError('Invalid phone number');
            }

            if (context.protectedStorage.query('users', { [identity]: identityValue }).length !== 0) {
                throw new ConflictError(`A user with the same ${identity} already exists`);
            }

            const hashedPassword = await hashPassword(password);
            // Recheck after the asynchronous KDF so concurrent requests cannot register the same identity.
            if (context.protectedStorage.query('users', { [identity]: identityValue }).length !== 0) {
                throw new ConflictError(`A user with the same ${identity} already exists`);
            }

            const newUser = {
                [identity]: identityValue,
                showContactInfo: body.showContactInfo === true,
                hashedPassword
            };
            if (phone) {
                newUser.phone = phone;
            }

            const storedUser = context.protectedStorage.add('users', newUser);
            const result = { ...storedUser };
            delete result.hashedPassword;

            const session = saveSession(result._id);
            result.accessToken = session.accessToken;

            return result;
        }

        async function login(body) {
            const targetUser = context.protectedStorage.query('users', { [identity]: body[identity] });
            if (targetUser.length == 1) {
                const user = targetUser[0];
                const passwordVerification = await verifyPassword(body.password, user.hashedPassword);
                if (passwordVerification.valid) {
                    if (passwordVerification.legacy) {
                        context.protectedStorage.merge('users', user._id, {
                            hashedPassword: await hashPassword(body.password)
                        });
                    }

                    const result = { ...user };
                    delete result.hashedPassword;

                    const session = saveSession(result._id);
                    result.accessToken = session.accessToken;

                    return result;
                } else {
                    throw new CredentialError('Login or password don\'t match');
                }
            } else {
                throw new CredentialError('Login or password don\'t match');
            }
        }

        function logout() {
            if (context.user === undefined || authenticatedSession === undefined) {
                throw new CredentialError('User session does not exist');
            }

            context.protectedStorage.delete('sessions', authenticatedSession._id);
            authenticatedSession = undefined;
            context.user = undefined;
        }

        function saveSession(userId) {
            let session = context.protectedStorage.add('sessions', { userId });
            const accessToken = crypto.randomBytes(32).toString('hex');
            session = context.protectedStorage.set('sessions', session._id, Object.assign({ accessToken }, session));
            return session;
        }

        function findSessionByToken(userToken) {
            return context.protectedStorage.query('sessions', { accessToken: userToken })[0];
        }
    };
}

async function hashPassword(password) {
    const salt = crypto.randomBytes(SCRYPT_SALT_LENGTH);
    const derivedKey = await scrypt(password, salt, SCRYPT_KEY_LENGTH, {
        N: SCRYPT_COST,
        r: SCRYPT_BLOCK_SIZE,
        p: SCRYPT_PARALLELIZATION,
        maxmem: SCRYPT_MAX_MEMORY
    });

    return [
        'scrypt',
        SCRYPT_VERSION,
        SCRYPT_COST,
        SCRYPT_BLOCK_SIZE,
        SCRYPT_PARALLELIZATION,
        salt.toString('hex'),
        derivedKey.toString('hex')
    ].join('$');
}

async function verifyPassword(password, storedHash) {
    if (typeof password !== 'string' || typeof storedHash !== 'string') {
        return { valid: false, legacy: false };
    }

    if (LEGACY_PASSWORD_HASH_PATTERN.test(storedHash)) {
        const expected = Buffer.from(storedHash, 'hex');
        const actual = legacyPasswordHash(password);
        return {
            valid: crypto.timingSafeEqual(actual, expected),
            legacy: true
        };
    }

    const parts = storedHash.split('$');
    if (
        parts.length !== 7 ||
        parts[0] !== 'scrypt' ||
        parts[1] !== SCRYPT_VERSION ||
        Number(parts[2]) !== SCRYPT_COST ||
        Number(parts[3]) !== SCRYPT_BLOCK_SIZE ||
        Number(parts[4]) !== SCRYPT_PARALLELIZATION ||
        !/^[a-f0-9]{32}$/i.test(parts[5]) ||
        !/^[a-f0-9]{128}$/i.test(parts[6])
    ) {
        return { valid: false, legacy: false };
    }

    const salt = Buffer.from(parts[5], 'hex');
    const expected = Buffer.from(parts[6], 'hex');
    const actual = await scrypt(password, salt, SCRYPT_KEY_LENGTH, {
        N: SCRYPT_COST,
        r: SCRYPT_BLOCK_SIZE,
        p: SCRYPT_PARALLELIZATION,
        maxmem: SCRYPT_MAX_MEMORY
    });

    return {
        valid: crypto.timingSafeEqual(actual, expected),
        legacy: false
    };
}

function legacyPasswordHash(password) {
    const hash = crypto.createHmac('sha256', LEGACY_PASSWORD_SECRET);
    hash.update(password);
    return hash.digest();
}

function isValidPhone(value) {
    const digits = value.replace(/\D/g, '');
    return /^\+?[0-9](?:[0-9(). -]*[0-9])?$/.test(value) &&
        digits.length >= 7 &&
        digits.length <= 15;
}

module.exports = initPlugin;