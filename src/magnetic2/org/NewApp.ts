import type { Hearing } from '../../http/raised.js';
import { hiddenBy } from '../../pages/own.js';
import { field } from '../board/pages.js';
import { m2PageScript } from '../client.js';
import { m2En } from '../texts.js';
import type { M2Page } from '../types.js';
import { M2_PAGES } from '../urls.js';
import { orgBoardPage } from './board.js';
import { flow, INK, say, textTheme } from './look.js';
import { foot, footButton, head, HEADING, KICKER, label, orgTitle, rowOf, sectionOf, TITLE, value, VALUE } from './panel.js';
import { BOARD_JS } from './script.js';

type Json = Record<string, unknown>;

const INFO = M2_PAGES.newApp;
const D = `$.data.${INFO.level}`;
const t = m2En;

/** The starters offered: a blank screen, or one of the library's app patterns (the server's `STARTER_PATTERNS`), by their chip's id */
const STARTERS = { blank: 'starterBlank', 'side-navigation': 'starterSide', 'top-navigation': 'starterTop', settings: 'starterSettings' } as const;
type Starter = keyof typeof STARTERS;
const STARTER_CODES = Object.keys(STARTERS) as Starter[];
const STARTER_WORDS: Record<Starter, string> = { blank: 'm2.org.new.starter.blank', 'side-navigation': 'm2.org.new.starter.side', 'top-navigation': 'm2.org.new.starter.top', settings: 'm2.org.new.starter.settings' };
/** A starter's flag: `starterOn_<code>` with the code's dashes dropped */
const flagOf = (code: string): string => `starterOn_${code.replace(/-/g, '')}`;

/** What New app hears beside the board's own: the description it keeps, the starter chosen, and the two ways to make it */
export const NEW_APP_HEARING: Hearing = {
    'describe.change': { keep: `${D}.describe` },
    ...Object.fromEntries(STARTER_CODES.map((code) => [`${STARTERS[code]}.change`, { name: 'starter', send: code }])),
    'makeAgent.press': { name: 'make', send: 'agent' },
    'makeHand.press': { name: 'make', send: 'hand' }
};

/** The kicker's words in a row: 12px muted capitals */
const KICKER_ROW = { text: { body: { size: '12px', weight: '400', leading: '1.21' } }, color: { text: { base: INK.muted } } } as const;

/** A starter's chip (S14): 12px, 5px 10px in, the chosen one violet and 600 */
function starterChip(code: Starter): Json {
    return {
        component: 'chip',
        edge: 'solid',
        selectable: true,
        _text: t(STARTER_WORDS[code]),
        '@id': STARTERS[code],
        '<-selected': `${D}.${flagOf(code)}`,
        theme: {
            text: { label: { size: '12px', weight: '400', leading: '1.21' } },
            space: { inset: { md: '10px' } },
            // the chip's least height is 3/4 of the control height, and its button inside takes that height again inside the
            // 1px edge: 24.52px (5px above and below a 14.52px line) and the edge, the artboard's 26.52px chip
            size: { control: { md: '32.6933px' } },
            color: { neutral: { soft: INK.card } },
            chip: { edge: INK.edge, weight: '400', selected: { fill: '#2e2a4f', color: INK.text, edge: INK.accent, weight: '600' } }
        }
    };
}

/** The description: its label 12px muted, then the box (#1b1c22, a 1.5px violet border, corners 8, 76px tall, 12px in at the sides, 20px lines) */
function describeField(): Json {
    return flow('column', 6, {
        label: say(t('m2.org.new.describe'), VALUE),
        field: {
            component: 'textareaField',
            _label: t('m2.org.new.describe'),
            titlePosition: 'hidden',
            _placeholder: t('m2.org.new.describePlaceholder'),
            rows: 2,
            maxLength: 4000,
            '<-value': `${D}.describe`,
            '@id': 'describe',
            theme: {
                text: { body: { size: '14px', leading: String(Math.round((20 / 14) * 10000) / 10000) } },
                field: { font: { size: '14px' } },
                // two 20px rows in 17px above and below and the 1.5px border, drawn 1px: the artboard's 76px box (its words sit 10px down)
                space: { gap: { sm: '17px' } },
                size: { control: { md: '0px' } },
                control: { radius: '8px', border: '1.5px', padding: { inline: '12px' } },
                color: { surface: { base: INK.row }, border: { strong: INK.accent } }
            }
        }
    });
}

function newAppPanel(): Json {
    const uses = (words: string, path: string, hidden?: string): Json => rowOf(label(words), value(path, { ...VALUE, color: INK.tealChip }), hidden === undefined ? {} : hiddenBy(hidden), { fill: INK.tealSoft });
    return {
        head: head({
            kicker: flow('row', 0, { in: say(t('m2.org.new.kicker'), KICKER), org: orgTitle(D, KICKER) }, { theme: KICKER_ROW }),
            title: say(t('m2.org.new.heading'), TITLE, { element: 'h2' })
        }),
        describe: describeField(),
        starter: sectionOf(t('m2.org.new.starter'), { chips: flow('row', 6, Object.fromEntries(STARTER_CODES.map((code) => [STARTERS[code], starterChip(code)])), { wrap: true, align: 'center' }) }),
        uses: flow('column', 6, {
            heading: flow('row', 0, { words: say(t('m2.org.new.uses'), HEADING), org: orgTitle(D, HEADING) }, { theme: textTheme(HEADING) }),
            theme: uses(t('m2.org.new.usesTheme'), `${D}.useTheme`, `${D}.noUseTheme`),
            data: uses(t('m2.org.new.usesData'), `${D}.useData`, `${D}.noUseData`),
            languages: uses(t('m2.org.new.usesLanguages'), `${D}.useLanguages`)
        }),
        cannot: say(t('m2.org.new.cannot'), VALUE, hiddenBy(`${D}.builds`)),
        ...foot({ agent: footButton('makeAgent', t('m2.org.new.makeAgent'), 'solid'), hand: footButton('makeHand', t('m2.org.new.makeHand'), 'outline') }, hiddenBy(`${D}.noBuild`))
    };
}

const page = orgBoardPage({
    info: INFO,
    title: t('m2.org.newApp.title'),
    panel: newAppPanel(),
    hearing: NEW_APP_HEARING,
    cards: {
        looks: {
            root: { units: [['app'], ['person']] },
            branch: { units: [['app', 'theme', 'language'], ['logic', 'percent']], types: ['apps', 'parts', 'locale'] },
            leaf: { units: [['screen']] },
            ghost: { units: [['beingMade']], types: ['newApp'] },
            note: {}
        },
        rootDim: true
    },
    tree: { leafWidth: 300, links: 'always', linkColor: '{color.info.base}', dim: true },
    fields: [
        field('orgName', 'string', ''),
        field('ownSpace', 'boolean', false),
        field('notOwnSpace', 'boolean', true),
        field('describe', 'string', ''),
        field('starter', 'string', 'blank'),
        ...STARTER_CODES.map((code) => field(flagOf(code), 'boolean', code === 'blank')),
        field('useTheme', 'string', ''),
        field('noUseTheme', 'boolean', true),
        field('useData', 'string', ''),
        field('noUseData', 'boolean', true),
        field('useLanguages', 'string', ''),
        field('builds', 'boolean', false),
        field('noBuild', 'boolean', true)
    ],
    sample: {
        orgName: 'Northwind',
        describe: 'A returns desk: customers ask to return an order, a clerk approves it and the stock goes back.',
        starter: 'side-navigation',
        ...Object.fromEntries(STARTER_CODES.map((code) => [flagOf(code), code === 'side-navigation'])),
        useTheme: 'harbor',
        noUseTheme: false,
        useData: 'orders, products',
        noUseData: false,
        useLanguages: 'en, de, fr',
        builds: true,
        noBuild: false
    }
});

/**
 * S14's script: loads the org board with the dashed new card from `/m2/api/org/<org>/new`, keeps the starter chosen,
 * then makes the app by the existing endpoint, named by the description's first words: by hand opens it, with the
 * agent it also sends the description as the app's first turn and opens the agent's thread. The agent box's words,
 * sent here, make the app with them as its description
 */
const SCRIPT = `${BOARD_JS}let making = false;
const STARTER_CODES = ${JSON.stringify(STARTER_CODES)};
page.on('route', (place) => {
    loadBoard('/m2/api/org/' + encodeURIComponent(place.orgId) + '/new', false).then(() => showSelection('new:app')).catch(() => undefined);
});
/** Chooses a starter: its chip on, the others off */
page.on('starter', (code) => {
    if (!STARTER_CODES.includes(code)) return;
    page.write(D + '.starter', code);
    for (const each of STARTER_CODES) page.write(D + '.starterOn_' + each.replace(/-/g, ''), each === code);
});
async function make(how, text) {
    if (making) return;
    making = true;
    try {
        const describe = String(text || page.known(D + '.describe') || '').trim();
        const name = describe.split(/\\s+/).slice(0, 4).join(' ');
        const made = await page.post('/m2/api/org/' + encodeURIComponent(page.place.orgId) + '/apps', { name, pattern: page.known(D + '.starter') || 'blank' });
        if (how === 'agent' && describe !== '') {
            await page.post('/edit/' + encodeURIComponent(made.id) + '/turns', { text: describe, focus: [] }).catch(() => undefined);
            page.go(made.href + '?agent=thread');
        } else page.go(made.href);
    } catch {
        // the frame's notice shows the refusal
    } finally {
        making = false;
    }
}
page.on('make', (how) => { make(how).catch(() => undefined); });
page.on('agentSend', (words) => { make('agent', words).catch(() => undefined); return true; });
`;

/** New app (S14) */
export const NEW_APP: M2Page = { spec: page.spec, hearing: page.hearing, script: m2PageScript(INFO.name, SCRIPT) };
