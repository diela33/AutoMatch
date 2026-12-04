const expect = require('chai').expect;

const authPlugin = require('../src/plugins/auth');
const storagePlugin = require('../src/plugins/storage');

function createAuthHarness(protectedData = { users: {}, sessions: {} }) {
    const decorateStorage = storagePlugin({
        seedData: {},
        protectedData
    });
    const decorateAuth = authPlugin({ identity: 'email' });

    return {
        createContext(accessToken) {
            const context = {};
            const headers = {};
            if (accessToken !== undefined) {
                headers['x-authorization'] = accessToken;
            }

            decorateStorage(context, { headers: {} });
            decorateAuth(context, { headers });
            return context;
        }
    };
}

async function expectRejected(promise, message) {
    try {
        await promise;
    } catch (error) {
        expect(error.message).to.include(message);
        return;
    }

    throw new Error(`Expected rejection containing "${message}"`);
}

function fnSpy(fn = () => { }) {
    const spy = (...params) => {
        spy.called = true;
        return fn(...params);
    };
    spy.called = false;
    return spy;
}

fnSpy.returns = data => {
    return fnSpy(() => data);
};


describe('Authentication plugin', () => {

    describe('Decoration', () => {
        const decorator = authPlugin({ identity: 'email' });
        let context;
        let request = { headers: {} };

        beforeEach(() => {
            context = {
                protectedStorage: {
                    get: fnSpy(),
                    add: fnSpy(),
                    set: fnSpy(),
                    delete: fnSpy(),
                    merge: fnSpy(),
                    query: fnSpy(),
                }
            };
            request = { headers: {} };
        });

        describe('Header parsing', () => {
            it('finds user by token', () => {
                const mockUser = { _id: '0001' };
                request.headers['x-authorization'] = 'AAAA';
                context.protectedStorage.query = fnSpy((_, query) => {
                    expect(query.accessToken).to.equal('AAAA');
                    return [{ userId: '0001' }];
                });
                context.protectedStorage.get = fnSpy((_, id) => {
                    expect(id).to.equal('0001');
                    return mockUser;
                });

                decorator(context, request);

                expect(context.user).to.equal(mockUser);
                expect(context.protectedStorage.query.called).to.be.true;
                expect(context.protectedStorage.get.called).to.be.true;
            });

            it('throws on missing session (bad token)', () => {
                request.headers['x-authorization'] = 'AAAA';
                context.protectedStorage.query = fnSpy.returns([]);

                expect(() => decorator(context, request)).to.throw('Invalid access token');
                expect(context.user).to.be.undefined;
            });

            it('throws on missing user (bad session)', () => {
                request.headers['x-authorization'] = 'AAAA';
                context.protectedStorage.query = fnSpy.returns([]);

                expect(() => decorator(context, request)).to.throw('Invalid access token');
                expect(context.user).to.be.undefined;
            });

        });

        describe('Register', () => {
            let registeredUser;

            describe('Happy path', () => {
                beforeEach(() => {
                    registeredUser = undefined;
                    context.protectedStorage.query = fnSpy((_, query) => {
                        expect(query.email).to.equal('a@a.a');
                        return [];
                    });
                    context.protectedStorage.add = fnSpy((collection, data) => {
                        switch (collection) {
                            case 'users':
                                expect(data.email).to.equal('a@a.a');
                                registeredUser = Object.assign(data, { _id: '0001' });
                                return registeredUser;
                            case 'sessions':
                                expect(data.userId).to.equal('0001');
                                return Object.assign(data, { _id: '0002' });
                        }
                    });
                    context.protectedStorage.set = fnSpy((_, id, session) => {
                        expect(id).to.equal('0002');
                        return Object.assign(session);
                    });
                });

                it('adds new user and saves session', async () => {
                    decorator(context, request);

                    await context.auth.register({ email: 'a@a.a', password: '123456', showContactInfo: true });

                    expect(context.protectedStorage.query.called).to.be.true;
                    expect(context.protectedStorage.add.called).to.be.true;
                    expect(context.protectedStorage.set.called).to.be.true;
                    expect(registeredUser.showContactInfo).to.equal(true);
                });

                it('registers when public contact sharing is disabled', async () => {
                    decorator(context, request);

                    const result = await context.auth.register({
                        email: 'a@a.a',
                        password: '123456',
                        showContactInfo: false
                    });

                    expect(result.accessToken).to.not.be.undefined;
                    expect(registeredUser.showContactInfo).to.equal(false);
                });

                it('defaults missing public contact consent to false', async () => {
                    decorator(context, request);

                    const result = await context.auth.register({
                        email: 'a@a.a',
                        password: '123456'
                    });

                    expect(result.accessToken).to.not.be.undefined;
                    expect(registeredUser.showContactInfo).to.equal(false);
                });

                it('returns token and omits hashed password upon success', async () => {
                    decorator(context, request);

                    const result = await context.auth.register({ email: 'a@a.a', password: '123456', showContactInfo: true });

                    expect(result.accessToken).to.not.be.undefined;
                    expect(result.hashedPassword).to.be.undefined;

                    expect(context.protectedStorage.query.called).to.be.true;
                    expect(context.protectedStorage.add.called).to.be.true;
                    expect(context.protectedStorage.set.called).to.be.true;
                });
            });

            describe('Error checking', () => {
                it('throws on missing identity', async () => {
                    decorator(context, request);
                    await expectRejected(context.auth.register({ password: '123456' }), 'Missing fields');
                });

                it('throws on missing password', async () => {
                    decorator(context, request);
                    await expectRejected(context.auth.register({ email: 'a@a.a' }), 'Missing fields');
                });

                it('throws on invalid email and empty password', async () => {
                    decorator(context, request);
                    await expectRejected(context.auth.register({
                        email: 'not-an-email',
                        password: '123456'
                    }), 'Missing fields');
                    await expectRejected(context.auth.register({
                        email: 'a@a.a',
                        password: ''
                    }), 'Missing fields');
                });

                it('throws when public contact consent is not a boolean', async () => {
                    decorator(context, request);
                    await expectRejected(context.auth.register({
                        email: 'a@a.a',
                        password: '123456',
                        showContactInfo: 'true'
                    }), 'showContactInfo must be a boolean');
                });

                it('continues to reject an invalid phone number', async () => {
                    decorator(context, request);
                    await expectRejected(context.auth.register({
                        email: 'a@a.a',
                        password: '123456',
                        phone: '123',
                        showContactInfo: false
                    }), 'Invalid phone number');
                });

                it('throws on existing identity', async () => {
                    context.protectedStorage.query = fnSpy.returns([{ _id: '0001', email: 'a@a.a' }]);

                    decorator(context, request);

                    await expectRejected(
                        context.auth.register({ email: 'a@a.a', password: '123456', showContactInfo: true }),
                        'A user with the same email already exists'
                    );
                    expect(context.protectedStorage.query.called).to.be.true;
                });
            });

        });

        describe('Login', () => {

            describe('Happy path', () => {
                beforeEach(() => {
                    context.protectedStorage.query = fnSpy((_, query) => {
                        expect(query.email).to.equal('a@a.a');
                        return [{ _id: '0001', email: 'a@a.a', hashedPassword: '83313014ed3e2391aa1332615d2f053cf5c1bfe05ca1cbcb5582443822df6eb1' }];
                    });
                    context.protectedStorage.add = fnSpy((_, session) => {
                        expect(session.userId).to.equal('0001');
                        return Object.assign(session, { _id: '0002' });
                    });
                    context.protectedStorage.set = fnSpy((_, id, session) => {
                        expect(id).to.equal('0002');
                        return Object.assign(session);
                    });
                });

                it('logs in user and saves session', async () => {
                    decorator(context, request);

                    await context.auth.login({ email: 'a@a.a', password: '123456' });

                    expect(context.protectedStorage.query.called).to.be.true;
                    expect(context.protectedStorage.add.called).to.be.true;
                    expect(context.protectedStorage.set.called).to.be.true;
                });

                it('returns token and omits hashed password upon success', async () => {
                    decorator(context, request);

                    const result = await context.auth.login({ email: 'a@a.a', password: '123456' });

                    expect(result.accessToken).to.not.be.undefined;
                    expect(result.hashedPassword).to.be.undefined;

                    expect(context.protectedStorage.query.called).to.be.true;
                    expect(context.protectedStorage.add.called).to.be.true;
                    expect(context.protectedStorage.set.called).to.be.true;
                });
            });

            describe('Error checking', () => {
                it('throws on wrong identity', async () => {
                    context.protectedStorage.query = fnSpy.returns([]);

                    decorator(context, request);
                    await expectRejected(
                        context.auth.login({ email: 'a@a.a', password: '123456' }),
                        'Login or password don\'t match'
                    );
                });

                it('throws on wrong password', async () => {
                    context.protectedStorage.query = fnSpy.returns([{
                        _id: '0001',
                        email: 'a@a.a',
                        hashedPassword: '83313014ed3e2391aa1332615d2f053cf5c1bfe05ca1cbcb5582443822df6eb1'
                    }]);

                    decorator(context, request);
                    await expectRejected(
                        context.auth.login({ email: 'a@a.a', password: '111111' }),
                        'Login or password don\'t match'
                    );
                });
            });

        });

        describe('Logout', () => {
            it('revokes only the authenticated token and rejects it afterward', async () => {
                const harness = createAuthHarness();
                const registration = await harness.createContext().auth.register({
                    email: 'logout@example.test',
                    password: 'correct-password'
                });
                const secondSession = await harness.createContext().auth.login({
                    email: 'logout@example.test',
                    password: 'correct-password'
                });
                const authenticatedContext = harness.createContext(registration.accessToken);

                expect(authenticatedContext.user.email).to.equal('logout@example.test');
                authenticatedContext.auth.logout();

                expect(() => harness.createContext(registration.accessToken))
                    .to.throw('Invalid access token');
                expect(harness.createContext(secondSession.accessToken).user.email)
                    .to.equal('logout@example.test');
                expect(() => authenticatedContext.auth.logout())
                    .to.throw('User session does not exist');
            });

            it('rejects invalid and already-revoked tokens', async () => {
                const harness = createAuthHarness();
                const registration = await harness.createContext().auth.register({
                    email: 'invalid-token@example.test',
                    password: 'correct-password'
                });
                const authenticatedContext = harness.createContext(registration.accessToken);

                authenticatedContext.auth.logout();

                expect(() => harness.createContext(registration.accessToken))
                    .to.throw('Invalid access token');
                expect(() => harness.createContext('not-a-valid-token'))
                    .to.throw('Invalid access token');
            });
        });
    });

    describe('Password hashing', () => {
        it('stores a salted scrypt hash instead of the password', async () => {
            const harness = createAuthHarness();
            const password = 'local-test-password';
            const registration = await harness.createContext().auth.register({
                email: 'hash@example.test',
                password
            });
            const storedUser = harness.createContext().protectedStorage.get(
                'users',
                registration._id
            );

            expect(storedUser.hashedPassword).to.match(
                /^scrypt\$1\$32768\$8\$1\$[a-f0-9]{32}\$[a-f0-9]{128}$/i
            );
            expect(JSON.stringify(storedUser)).to.not.include(password);
            expect(registration.hashedPassword).to.be.undefined;
        });

        it('accepts the correct password and rejects an incorrect password', async () => {
            const harness = createAuthHarness();
            await harness.createContext().auth.register({
                email: 'login@example.test',
                password: 'local-test-password'
            });

            const loginResult = await harness.createContext().auth.login({
                email: 'login@example.test',
                password: 'local-test-password'
            });

            expect(loginResult.accessToken).to.be.a('string');
            await expectRejected(harness.createContext().auth.login({
                email: 'login@example.test',
                password: 'wrong-password'
            }), 'Login or password don\'t match');
        });

        it('generates a different salt for each user', async () => {
            const harness = createAuthHarness();
            const firstUser = await harness.createContext().auth.register({
                email: 'first@example.test',
                password: 'shared-test-password'
            });
            const secondUser = await harness.createContext().auth.register({
                email: 'second@example.test',
                password: 'shared-test-password'
            });
            const firstHash = harness.createContext().protectedStorage.get(
                'users',
                firstUser._id
            ).hashedPassword;
            const secondHash = harness.createContext().protectedStorage.get(
                'users',
                secondUser._id
            ).hashedPassword;

            expect(firstHash.split('$')[5]).to.not.equal(secondHash.split('$')[5]);
        });

        it('upgrades a valid legacy hash after a successful login', async () => {
            const harness = createAuthHarness({
                users: {
                    'legacy-user': {
                        email: 'legacy@example.test',
                        hashedPassword: '83313014ed3e2391aa1332615d2f053cf5c1bfe05ca1cbcb5582443822df6eb1'
                    }
                },
                sessions: {}
            });

            const result = await harness.createContext().auth.login({
                email: 'legacy@example.test',
                password: '123456'
            });
            const storedUser = harness.createContext().protectedStorage.get(
                'users',
                'legacy-user'
            );

            expect(result.accessToken).to.be.a('string');
            expect(result.hashedPassword).to.be.undefined;
            expect(storedUser.hashedPassword).to.match(/^scrypt\$1\$/);
        });

        it('leaves a legacy hash unchanged after an incorrect password', async () => {
            const legacyHash = '83313014ed3e2391aa1332615d2f053cf5c1bfe05ca1cbcb5582443822df6eb1';
            const harness = createAuthHarness({
                users: {
                    'legacy-user': {
                        email: 'legacy@example.test',
                        hashedPassword: legacyHash
                    }
                },
                sessions: {}
            });

            await expectRejected(harness.createContext().auth.login({
                email: 'legacy@example.test',
                password: 'wrong-password'
            }), 'Login or password don\'t match');

            expect(harness.createContext().protectedStorage.get(
                'users',
                'legacy-user'
            ).hashedPassword).to.equal(legacyHash);
        });

        it('rejects malformed or corrupted scrypt hashes without an internal error', async () => {
            const harness = createAuthHarness({
                users: {
                    'malformed-user': {
                        email: 'malformed@example.test',
                        hashedPassword: 'scrypt$1$invalid$8$1$not-a-salt$not-a-hash'
                    },
                    'corrupted-user': {
                        email: 'corrupted@example.test',
                        hashedPassword: 'scrypt$1$32768$8$1$00112233445566778899aabbccddeeff$' +
                            '0'.repeat(128)
                    }
                },
                sessions: {}
            });

            await expectRejected(harness.createContext().auth.login({
                email: 'malformed@example.test',
                password: 'test-password'
            }), 'Login or password don\'t match');
            await expectRejected(harness.createContext().auth.login({
                email: 'corrupted@example.test',
                password: 'test-password'
            }), 'Login or password don\'t match');
        });

        it('prevents duplicate registration when async hashing overlaps', async () => {
            const harness = createAuthHarness();
            const registrations = await Promise.allSettled([
                harness.createContext().auth.register({
                    email: 'race@example.test',
                    password: 'first-password'
                }),
                harness.createContext().auth.register({
                    email: 'race@example.test',
                    password: 'second-password'
                })
            ]);

            expect(registrations.filter(result => result.status === 'fulfilled')).to.have.length(1);
            expect(registrations.filter(result => result.status === 'rejected')).to.have.length(1);
            expect(harness.createContext().protectedStorage.get('users')).to.have.length(1);
        });
    });

    describe('Identity overloading', () => {
        const decorator = authPlugin({ identity: 'username' });
        let context;
        let request = { headers: {} };

        beforeEach(() => {
            context = {
                protectedStorage: {
                    get: fnSpy(),
                    add: fnSpy(),
                    set: fnSpy(),
                    delete: fnSpy(),
                    merge: fnSpy(),
                    query: fnSpy(),
                }
            };
            request = { headers: {} };
        });

        it('register works with username', async () => {
            context.protectedStorage.query = fnSpy((_, query) => {
                expect(query.username).to.equal('aaa');
                return [];
            });
            context.protectedStorage.add = fnSpy((collection, data) => {
                switch (collection) {
                    case 'users':
                        expect(data.username).to.equal('aaa');
                        return Object.assign(data, { _id: '0001' });
                    case 'sessions':
                        expect(data.userId).to.equal('0001');
                        return Object.assign(data, { _id: '0002' });
                }
            });
            context.protectedStorage.set = fnSpy((_, id, session) => {
                expect(id).to.equal('0002');
                return Object.assign(session);
            });

            decorator(context, request);

            await context.auth.register({ username: 'aaa', password: '123456', showContactInfo: true });

            expect(context.protectedStorage.query.called).to.be.true;
            expect(context.protectedStorage.add.called).to.be.true;
            expect(context.protectedStorage.set.called).to.be.true;
        });

        it('login works with username', async () => {
            context.protectedStorage.query = fnSpy((_, query) => {
                expect(query.username).to.equal('aaa');
                return [{ _id: '0001', username: 'aaa', hashedPassword: '83313014ed3e2391aa1332615d2f053cf5c1bfe05ca1cbcb5582443822df6eb1' }];
            });
            context.protectedStorage.add = fnSpy((_, session) => {
                expect(session.userId).to.equal('0001');
                return Object.assign(session, { _id: '0002' });
            });
            context.protectedStorage.set = fnSpy((_, id, session) => {
                expect(id).to.equal('0002');
                return Object.assign(session);
            });

            decorator(context, request);

            await context.auth.login({ username: 'aaa', password: '123456' });

            expect(context.protectedStorage.query.called).to.be.true;
            expect(context.protectedStorage.add.called).to.be.true;
            expect(context.protectedStorage.set.called).to.be.true;
        });
    });

});
