const expect = require('chai').expect;

const storagePlugin = require('../src/plugins/storage');
const usersService = require('../src/services/users');

const ownerId = 'contact-test-owner';
const carId = 'contact-test-car';

function createContext(showContactInfo) {
    const context = { params: {} };
    const request = { method: 'GET', headers: {} };
    const user = {
        email: 'seller@example.test',
        phone: '+359888123456'
    };

    if (showContactInfo !== undefined) {
        user.showContactInfo = showContactInfo;
    }

    storagePlugin({
        seedData: {
            cars: {
                [carId]: {
                    _ownerId: ownerId
                }
            }
        },
        protectedData: {
            users: {
                [ownerId]: user
            },
            sessions: {}
        }
    })(context, request);

    return context;
}

function getPublicContacts(context) {
    return usersService(context, {
        method: 'GET',
        tokens: ['contact', carId],
        query: {},
        body: undefined
    });
}

describe('User contact service', () => {
    it('does not return public contacts when sharing is disabled', async () => {
        const contacts = await getPublicContacts(createContext(false));

        expect(contacts).to.deep.equal({});
    });

    it('does not return public contacts when the sharing setting is missing', async () => {
        const context = createContext();
        const user = context.protectedStorage.get('users', ownerId);
        const contacts = await getPublicContacts(context);

        expect(user).to.not.have.property('showContactInfo');
        expect(contacts).to.not.have.property('email');
        expect(contacts).to.not.have.property('phone');
    });

    it('returns public contacts when sharing is enabled', async () => {
        const contacts = await getPublicContacts(createContext(true));

        expect(contacts).to.deep.equal({
            email: 'seller@example.test',
            phone: '+359888123456'
        });
    });

    it('allows the owner to enable contact sharing after registration', async () => {
        const context = createContext(false);
        context.user = { _id: ownerId };

        await usersService(context, {
            method: 'PATCH',
            tokens: ['contact-settings'],
            query: {},
            body: {
                showContactInfo: true
            }
        });

        const contacts = await getPublicContacts(context);
        expect(contacts.email).to.equal('seller@example.test');
        expect(contacts.phone).to.equal('+359888123456');
    });
});
