// The settings a page shows from the facts of its data (docs/design/editor-all-stateui.md 6u): the edge writes facts
// (a list, a text, whether an org has SSO), and the page's own rules turn each into the flag a node shows or hides by
// (`no*`, `has*`), when the page starts and whenever the fact changes. A flag is never data.

/**
 * A rule for each flag: `flags` maps a flag's path to the facts it is computed from (a path, or a list of them) and the
 * expression that computes it. A flag of more than one fact gets a rule per fact
 */
export function factRules(flags) {
    return Object.fromEntries(
        Object.entries(flags).flatMap(([flag, [facts, expression]]) => {
            // A node's own setting is named after its node: `#settingsPersona.hidden` is `settingsPersonaHidden`
            const steps = flag.replace(/^#/, '').split('.');
            const name = steps.length > 1 && steps.at(-1) === 'hidden' ? `${steps.at(-2)}Hidden` : steps.at(-1);
            const watched = Array.isArray(facts) ? facts : [facts];
            return watched.map((path, index) => [
                `rules.fact_${name}${index === 0 ? '' : `_${index}`}`,
                { when: { path }, onLoad: true, do: [{ command: 'set', target: flag, value: `{{ ${expression} }}` }], runs: 'browser' }
            ]);
        })
    );
}

/** Whether a text of the page is empty, so its line hides */
export const blank = (path) => [path, `(${path} ?? '') == ''`];
/** Whether a list of the page has no records */
export const none = (path) => [path, `size(${path} ?? {}) == 0`];
/** Whether a list of the page has records */
export const some = (path) => [path, `size(${path} ?? {}) > 0`];
