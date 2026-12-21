// Magnetic's settings as data (docs/design/statenet-seed.md, Decisions): the system owner's dataset `settings`, one
// record `site`, kept across reseeds (the seed folder's `kept.json`): the seed fills it only while it is empty. The
// edge reads it (statenet's src/edge/settings/Settings.ts) and admins edit it on the admin page's Settings tab. Never
// a secret: the keys and passwords stay in the server's environment.
import { field } from './pages.mjs';

/** The dataset, its model and its one record */
export const SETTINGS_DATASET = 'settings';
export const SETTINGS_MODEL = 'magnetic-settings';
export const SETTINGS_RECORD = 'site';

/** The fields, with the defaults a new statenet starts with */
export const SETTINGS_FIELDS = [
    // The service's name: the brand texts, and who an invite from the server comes from
    field('name', 'string', 'Magnetic'),
    // The amounts of agent use people may buy, in dollars, comma-separated
    field('topUps', 'string', '10, 25, 50'),
    // The name of the company's own org, which the server makes (empty: its slug)
    field('companyOrgName', 'string', ''),
    // Who runs the server and where privacy requests and feedback go; both empty: no privacy page
    field('operator', 'string', ''),
    field('contactEmail', 'string', '')
];

/** The record the seed fills the dataset with: every field at its default */
export const SETTINGS_DEFAULTS = Object.fromEntries(SETTINGS_FIELDS.map((each) => [each.field, each.default]));
