import { pathOf } from './frame/frameData.js';
import { M2_PAGES, matchM2Path, m2Url, withQuery } from './urls.js';
import type { M2PageKey } from './urls.js';

const ORG = '0b8e2a52-4f1c-4d7e-9a43-7d1f2c3b4a5e';

describe("magnetic2's addresses", () => {
    it.each([
        ['/m2', 'you', {}],
        ['/m2/data', 'yourData', {}],
        [`/m2/orgs/${ORG}`, 'org', { orgId: ORG }],
        ['/m2/orgs/me', 'org', { orgId: 'me' }],
        ['/m2/orgs/me/new', 'newApp', { orgId: 'me' }],
        [`/m2/orgs/${ORG}/people`, 'people', { orgId: ORG }],
        [`/m2/orgs/${ORG}/plan`, 'plan', { orgId: ORG }],
        [`/m2/orgs/${ORG}/sign-in`, 'signIn', { orgId: ORG }],
        ['/m2/orgs/me/apps/abc-1', 'app', { orgId: 'me', appId: 'abc-1' }],
        ['/m2/orgs/me/apps/abc-1/screens/home', 'screen', { orgId: 'me', appId: 'abc-1', screen: 'home' }],
        ['/m2/orgs/me/apps/abc-1/settings', 'appSettings', { orgId: 'me', appId: 'abc-1' }],
        ['/m2/orgs/me/apps/abc-1/turn', 'turn', { orgId: 'me', appId: 'abc-1' }],
        ['/m2/orgs/me/apps/abc-1/locale', 'locale', { orgId: 'me', appId: 'abc-1' }],
        ['/m2/orgs/me/themes/brand', 'theme', { orgId: 'me', theme: 'brand' }],
        ['/m2/orgs/me/logic/orders', 'logic', { orgId: 'me', logic: 'orders' }],
        ['/m2/orgs/me/data', 'data', { orgId: 'me' }],
        ['/m2/orgs/me/locale', 'locale', { orgId: 'me' }]
    ])('should read %s as the %s level, and write it back the same', (path, key, params) => {
        // Act
        const matched = matchM2Path(path);

        // Assert
        expect(matched?.key).toBe(key);
        expect(matched?.params).toEqual(params);
        expect(pathOf(key as M2PageKey, matched?.params ?? {})).toBe(path);
    });

    it.each(['/m2/orgs', '/m2/orgs/acme', '/m2/orgs/me/people', '/m2/orgs/me/apps/new', '/m2/x', '/m2/orgs/me/apps/a/screens/Home'])('should read %s as none of magnetic2', (path) => {
        // Act
        const matched = matchM2Path(path);

        // Assert
        expect(matched).toBeUndefined();
    });

    it('should give every screen of the design S1-S16 a page', () => {
        // Arrange
        const screens: string[] = Object.values(M2_PAGES).flatMap((page) => [...page.screens]);

        // Act
        const missing = Array.from({ length: 16 }, (_, index) => `S${index + 1}`).filter((screen) => !screens.includes(screen));

        // Assert
        expect(missing).toEqual([]);
    });

    it('should keep the selection and open panel in the query, dropping empty values', () => {
        // Act
        const url = withQuery(m2Url.app('me', 'a1'), { sel: 'screen:home', panel: '', agent: undefined });

        // Assert
        expect(url).toBe('/m2/orgs/me/apps/a1?sel=screen%3Ahome');
    });
});
