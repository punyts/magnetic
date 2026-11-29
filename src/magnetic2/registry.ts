import { FRAME, FRAME_HEARING } from './frame/FramePage.js';
import { APP_GROUP } from './app/index.js';
import { LOCALE_GROUP } from './locale/index.js';
import { ORG_GROUP } from './org/index.js';
import { PARTS_GROUP } from './parts/index.js';
import { PERSON_GROUP } from './person/index.js';
import type { PageSpec } from '../pages/PageSpec.js';
import type { Hearing } from '../http/raised.js';
import type { M2Group, M2Page } from './types.js';
import { M2_PAGES } from './urls.js';

/**
 * magnetic2's one registry: each group's index.ts, imported here and nowhere else. A group adds and changes pages,
 * texts and endpoints in its own folder; this file does not change when it does
 */
export const M2_GROUPS: readonly M2Group[] = [PERSON_GROUP, ORG_GROUP, APP_GROUP, PARTS_GROUP, LOCALE_GROUP];

/** Every page of the groups, by its name */
export const M2_PAGE_BY_NAME: ReadonlyMap<string, M2Page> = new Map(M2_GROUPS.flatMap((group) => group.pages.map((page) => [page.spec.name, page] as const)));

/** The frame and every page, as SitePages lists them for /admin/pages */
export const M2_SPECS: readonly PageSpec[] = [FRAME, ...M2_GROUPS.flatMap((group) => group.pages.map((page) => page.spec))];

/** A page's spec and table by its name, the frame's too */
export function m2PageOf(name: string): { readonly spec: PageSpec; readonly hearing: Hearing } | undefined {
    return name === FRAME.name ? { spec: FRAME, hearing: FRAME_HEARING } : M2_PAGE_BY_NAME.get(name);
}

/** What is wrong with the registry: a page of `M2_PAGES` no group has, a page in the wrong group, a name twice */
export function registryGaps(groups: readonly M2Group[] = M2_GROUPS): string[] {
    const gaps: string[] = [];
    const seen = new Set<string>();
    for (const group of groups) {
        for (const page of group.pages) {
            const info = Object.values(M2_PAGES).find((each) => each.name === page.spec.name);
            if (info === undefined) gaps.push(`${page.spec.name} is not one of M2_PAGES`);
            else if (info.group !== group.name) gaps.push(`${page.spec.name} belongs to ${info.group}, not ${group.name}`);
            if (seen.has(page.spec.name)) gaps.push(`${page.spec.name} is registered twice`);
            seen.add(page.spec.name);
        }
    }
    for (const info of Object.values(M2_PAGES)) if (!seen.has(info.name)) gaps.push(`No group has ${info.name}`);
    return gaps;
}
