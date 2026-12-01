import { homeOfPage } from '../home/HomeApp.js';
import type { HomeData } from '../home/HomeApp.js';
import type { RunningMagnetic } from '../server/startMagnetic.js';

/** What the "Your apps" of the person signed in with `cookie` lists, as the page at `/` carries it */
export async function homeOf(magnetic: RunningMagnetic, cookie: string): Promise<HomeData & { status: number; page: string }> {
    const response = await fetch(`${magnetic.origin}/`, { redirect: 'manual', headers: { Cookie: cookie } });
    const page = await response.text();
    return { status: response.status, page, ...homeOfPage(page) };
}
