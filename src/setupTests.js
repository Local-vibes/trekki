import '@testing-library/jest-dom';
// JSDOM usually handles localStorage, but sometimes we need to be explicit if it's missing
if (!globalThis.localStorage) {
    globalThis.localStorage = {
        getItem: () => null,
        setItem: () => { },
        removeItem: () => { },
        clear: () => { },
        length: 0,
        key: () => null,
    };
}


import { vi, beforeEach } from 'vitest';

const DEFAULT_STATE = {
    lists: [{
        id: 'default',
        name: 'General',
        items: [],
        createdAt: new Date().toISOString()
    }],
    activeListId: 'default'
};

const DEFAULT_USER = {
    id: 'user-1',
    email: 'test@example.com',
    name: 'Test User',
    avatar: null,
};

function createFetchMock(initialState = DEFAULT_STATE, user = DEFAULT_USER) {
    let state = structuredClone(initialState);
    let currentUser = user ? structuredClone(user) : null;
    return vi.fn(async (url, options = {}) => {
        const path = typeof url === 'string' ? url : url.url;
        if (path.endsWith('/auth/me')) {
            if (currentUser) {
                return { ok: true, json: async () => structuredClone(currentUser) };
            }
            return { ok: false, status: 401, json: async () => ({ error: 'Not authenticated', authEnabled: true }) };
        }
        if (path.endsWith('/auth/logout')) {
            currentUser = null;
            return { ok: true, json: async () => ({ ok: true }) };
        }
        if (path.endsWith('/api/state') && (!options.method || options.method === 'GET')) {
            if (!currentUser) {
                return { ok: false, status: 401, json: async () => ({ error: 'Not authenticated' }) };
            }
            return {
                ok: true,
                json: async () => structuredClone(state),
            };
        }
        if (path.endsWith('/api/state') && options.method === 'PUT') {
            if (!currentUser) {
                return { ok: false, status: 401, json: async () => ({ error: 'Not authenticated' }) };
            }
            const body = JSON.parse(options.body);
            state = structuredClone(body);
            return {
                ok: true,
                json: async () => structuredClone(state),
            };
        }
        return { ok: false, status: 404, json: async () => ({ error: 'Not found' }) };
    });
}

beforeEach(() => {
    globalThis.fetch = createFetchMock();
});
