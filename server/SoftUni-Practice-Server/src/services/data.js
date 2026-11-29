/*
 * This service requires storage and auth plugins
 */
const Service = require('./Service');
const crud = require('../common/crud');
const { RequestError } = require('../common/errors');


const dataService = new Service();
dataService.get(':collection', crud.get);
dataService.post(':collection', post);
dataService.put(':collection', put);
dataService.patch(':collection', patch);
dataService.delete(':collection', crud.delete);

const partFields = [
    'title',
    'brand',
    'category',
    'compatibleVehicle',
    'price',
    'condition',
    'description',
    'imageUrl'
];
const maxImageSize = 2 * 1024 * 1024;

function post(context, tokens, query, body) {
    if (context.params.collection === 'parts') {
        body = validatePart(body);
    }

    return crud.post(context, tokens, query, body);
}

function put(context, tokens, query, body) {
    if (context.params.collection === 'parts') {
        body = validatePart(body);
    }

    return crud.put(context, tokens, query, body);
}

function patch(context, tokens, query, body) {
    if (context.params.collection === 'parts' && tokens.length === 1) {
        body = validatePart(body, true);
    }

    return crud.patch(context, tokens, query, body);
}

function validatePart(data, partial = false) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
        throw new RequestError('Invalid parts data');
    }

    const fields = Object.keys(data);
    if (
        fields.length === 0 ||
        fields.some(field => !partFields.includes(field))
    ) {
        throw new RequestError('Invalid parts fields');
    }

    const result = {};
    for (const field of ['title', 'brand', 'category', 'description']) {
        const hasField = Object.prototype.hasOwnProperty.call(data, field);
        if (!hasField && partial) {
            continue;
        }

        if (typeof data[field] !== 'string' || !data[field].trim()) {
            throw new RequestError(`${field} must be a non-empty string`);
        }
        result[field] = data[field].trim();
    }

    if (Object.prototype.hasOwnProperty.call(data, 'compatibleVehicle')) {
        if (typeof data.compatibleVehicle !== 'string') {
            throw new RequestError('compatibleVehicle must be a string');
        }
        result.compatibleVehicle = data.compatibleVehicle.trim();
    } else if (!partial) {
        result.compatibleVehicle = '';
    }

    if (Object.prototype.hasOwnProperty.call(data, 'price')) {
        if (
            typeof data.price !== 'number' ||
            !Number.isFinite(data.price) ||
            data.price < 0
        ) {
            throw new RequestError('price must be a non-negative number');
        }
        result.price = data.price;
    } else if (!partial) {
        throw new RequestError('price is required');
    }

    if (Object.prototype.hasOwnProperty.call(data, 'condition')) {
        if (!['new', 'used'].includes(data.condition)) {
            throw new RequestError('condition must be new or used');
        }
        result.condition = data.condition;
    } else if (!partial) {
        throw new RequestError('condition is required');
    }

    if (Object.prototype.hasOwnProperty.call(data, 'imageUrl')) {
        result.imageUrl = validateImageUrl(data.imageUrl);
    } else if (!partial) {
        result.imageUrl = '';
    }

    return result;
}

function validateImageUrl(value) {
    if (typeof value !== 'string') {
        throw new RequestError('imageUrl must be a string');
    }

    const imageUrl = value.trim();
    if (!imageUrl) {
        return '';
    }

    if (/^data:/i.test(imageUrl)) {
        const match = /^data:image\/[a-z0-9.+-]+;base64,([a-z0-9+/]+={0,2})$/i.exec(imageUrl);
        if (!match) {
            throw new RequestError('imageUrl must be an HTTP(S) URL or a base64 image');
        }

        const imageData = Buffer.from(match[1], 'base64');
        const normalizedBase64 = imageData.toString('base64').replace(/=+$/, '');
        if (
            imageData.length > maxImageSize ||
            normalizedBase64 !== match[1].replace(/=+$/, '')
        ) {
            throw new RequestError('imageUrl contains an invalid or oversized image');
        }

        return imageUrl;
    }

    let url;
    try {
        url = new URL(imageUrl);
    } catch {
        throw new RequestError('imageUrl must be an HTTP(S) URL or a base64 image');
    }

    if (!['http:', 'https:'].includes(url.protocol) || !url.hostname) {
        throw new RequestError('imageUrl must be an HTTP(S) URL or a base64 image');
    }

    return imageUrl;
}

module.exports = dataService.parseRequest;