/*
 * This service requires storage and auth plugins
 */

const { AuthorizationError, NotFoundError, RequestError } = require('../common/errors');
const Service = require('./Service');


const userService = new Service();

userService.get('me', getSelf);
userService.get('contact', getPublicContact);
userService.post('register', onRegister);
userService.post('login', onLogin);
userService.get('logout', onLogout);
userService.patch('contact-settings', updateContactSettings);


function getSelf(context, tokens, query, body) {
    if (context.user) {
        const result = Object.assign({}, context.user);
        delete result.hashedPassword;
        return result;
    } else {
        throw new AuthorizationError();
    }
}

function getPublicContact(context, tokens, query, body) {
    if (tokens.length === 2 && tokens[0] === 'parts') {
        return getPublicPartContact(context, tokens[1], query, body);
    }

    if (
        tokens.length !== 1 ||
        typeof tokens[0] !== 'string' ||
        !tokens[0].trim() ||
        tokens[0] !== tokens[0].trim() ||
        Object.keys(query || {}).length > 0 ||
        (body !== undefined && body !== '')
    ) {
        throw new RequestError('A car ID is required');
    }

    const car = getRecordOrNotFound(context.storage, 'cars', tokens[0]);
    return getPublicSellerContacts(context, car);
}

function getPublicPartContact(context, partId, query, body) {
    if (
        typeof partId !== 'string' ||
        !partId.trim() ||
        partId !== partId.trim() ||
        Object.keys(query || {}).length > 0 ||
        (body !== undefined && body !== '')
    ) {
        throw new RequestError('A part ID is required');
    }

    const part = getRecordOrNotFound(context.storage, 'parts', partId);
    return getPublicSellerContacts(context, part);
}

function getPublicSellerContacts(context, listing) {
    const ownerId = listing && listing._ownerId;
    if (typeof ownerId !== 'string' || !ownerId.trim()) {
        throw new NotFoundError();
    }

    const seller = getRecordOrNotFound(context.protectedStorage, 'users', ownerId);
    if (seller.showContactInfo !== true) {
        return {};
    }

    const contacts = {};
    if (typeof seller.email === 'string' && seller.email.trim()) {
        contacts.email = seller.email.trim();
    }
    if (typeof seller.phone === 'string' && seller.phone.trim()) {
        contacts.phone = seller.phone.trim();
    }

    return contacts;
}

function updateContactSettings(context, tokens, query, body) {
    if (!context.user || typeof context.user._id !== 'string' || !context.user._id) {
        throw new AuthorizationError();
    }
    if (
        tokens.length !== 0 ||
        Object.keys(query || {}).length > 0 ||
        !body ||
        typeof body !== 'object' ||
        Array.isArray(body)
    ) {
        throw new RequestError('Invalid contact settings');
    }

    const allowedFields = ['showContactInfo', 'phone'];
    const fields = Object.keys(body);
    if (
        fields.length === 0 ||
        fields.some(field => !allowedFields.includes(field))
    ) {
        throw new RequestError('Invalid contact settings');
    }

    const changes = {};
    if (Object.prototype.hasOwnProperty.call(body, 'showContactInfo')) {
        if (typeof body.showContactInfo !== 'boolean') {
            throw new RequestError('showContactInfo must be a boolean');
        }
        changes.showContactInfo = body.showContactInfo;
    }

    if (Object.prototype.hasOwnProperty.call(body, 'phone')) {
        if (typeof body.phone !== 'string') {
            throw new RequestError('Invalid phone number');
        }
        const phone = body.phone.trim();
        if (phone && !isValidPhone(phone)) {
            throw new RequestError('Invalid phone number');
        }
        changes.phone = phone;
    }

    let updatedUser;
    try {
        updatedUser = context.protectedStorage.merge('users', context.user._id, changes);
    } catch (error) {
        if (error instanceof ReferenceError) {
            throw new NotFoundError();
        }
        throw error;
    }

    return {
        showContactInfo: updatedUser.showContactInfo === true,
        phone: typeof updatedUser.phone === 'string' ? updatedUser.phone : ''
    };
}

function getRecordOrNotFound(storage, collection, id) {
    try {
        return storage.get(collection, id);
    } catch (error) {
        if (error instanceof ReferenceError) {
            throw new NotFoundError();
        }
        throw error;
    }
}

function isValidPhone(value) {
    const digits = value.replace(/\D/g, '');
    return /^\+?[0-9](?:[0-9(). -]*[0-9])?$/.test(value) &&
        digits.length >= 7 &&
        digits.length <= 15;
}

function onRegister(context, tokens, query, body) {
    return context.auth.register(body);
}

function onLogin(context, tokens, query, body) {
    return context.auth.login(body);
}

function onLogout(context, tokens, query, body) {
    return context.auth.logout();
}

module.exports = userService.parseRequest;