// A person's settings (docs/design/person-settings.md): the system seed's model `personSettings`, which the edge checks
// `<person>/settings` against (statenet's src/edge/person/settings.ts). A closed list: the mode, the motion and the
// language, each from its own list, and the persona in use, which stays on the device (`@local`). No defaults: a
// setting the person never set is absent, and the edge falls back to the system's mode and motion and the browser's
// language.

/** The model's name */
export const PERSON_SETTINGS_MODEL = 'personSettings';

/** The fields the model keeps on the device: the persona in use is per device (owner, 2026-12-02) */
export const PERSON_SETTINGS_LOCAL = ['persona'];

const oneOf = (name, values) => ({ op: 'set', field: name, type: 'string', validators: { oneOf: values } });

/** The fields */
export const PERSON_SETTINGS_FIELDS = [
    oneOf('mode', ['system', 'light', 'dark']),
    oneOf('motion', ['system', 'reduced', 'full']),
    // The languages Magnetic speaks
    oneOf('language', ['en', 'de', 'fr', 'es']),
    { op: 'set', field: 'persona', type: 'string' }
];
