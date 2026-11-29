import { hiddenBy } from '../../pages/own.js';
import { choice, countWord } from '../board/words.js';
import { m2En } from '../texts.js';
import { allPieces, lineOf, ownOr, typeWords } from './cards.js';
import type { Unit } from './cards.js';
import { box, flow, GROTESK, halves, INK, say, show, SPACER, textTheme } from './look.js';
import type { Look } from './look.js';

type Json = Record<string, unknown>;

/**
 * The org group's panel parts at the artboards' measures (S2, S9, S14): a head of a kicker, a title and a line, sections
 * of a heading and rows, tiles, a warning and the foot's two buttons
 */

export const KICKER: Look = { size: 12, color: INK.muted, caps: true };
export const TITLE: Look = { size: 26, weight: 600, family: GROTESK };
export const SUBTITLE: Look = { size: 13, color: INK.muted };
export const HEADING: Look = { size: 14, weight: 600 };
export const BODY: Look = { size: 14 };
export const VALUE: Look = { size: 12, color: INK.muted };

/** The head: the kicker, the title and what follows, 4px apart */
export function head(children: Json, extra: Json = {}): Json {
    return flow('column', 4, children, extra);
}

/** The org's name, or the own space's words: the panel's title, or in the look given inside a line */
export function orgTitle(base: string, look: Look = TITLE): Json {
    return ownOr(base, `${base}.orgName`, { textRole: 'body', ...(look === TITLE && { element: 'h2' }), ...(look.caps === true && { caps: true }), theme: textTheme(look) });
}

/** A section: its heading (14px 600) and its parts, 6px apart */
export function sectionOf(heading: string, children: Json, extra: Json = {}): Json {
    return flow('column', 6, { heading: say(heading, HEADING), ...children }, extra);
}

/** A row of a section: a label and a value on #1b1c22, corners 8, 10px 12px in */
export function rowOf(label: Json, value: Json, extra: Json = {}, look: { fill?: string; border?: string } = {}): Json {
    return box({ fill: look.fill ?? INK.row, ...(look.border !== undefined && { border: look.border }), radius: 8, padding: '10px 12px', gap: 10 }, { label, gap: SPACER, value }, extra);
}

/** A label's words */
export const label = (words: string, look: Look = BODY): Json => say(words, look);
/** A value from data */
export const value = (path: string, look: Look = VALUE): Json => show(path, look, { align: 'end' });

/** A tile of a number: the number (Space Grotesk 22 600) over its words (on the 17px line of the artboard's 14px text), on #1b1c22, corners 10, 12px in */
export function tile(path: string, words: string): Json {
    return box({ fill: INK.row, radius: 10, padding: '12px' }, { number: show(path, { size: 22, weight: 600, family: GROTESK }), words: say(words, { ...VALUE, leading: '17px' }) }, { direction: 'column', align: 'start' });
}

/** An amber note: 13px on 19px lines, 12px 14px in, corners 10 */
export const WARN: Look = { size: 13, color: INK.amber, leading: '19px' };
export function warning(children: Json, extra: Json = {}): Json {
    return box({ fill: INK.amberSoft, radius: 10, padding: '12px 14px' }, { words: flow('row', 0, children, { wrap: true, align: 'start', theme: textTheme(WARN) }) }, { direction: 'column', align: 'stretch', ...extra });
}

/**
 * A button of the foot: 44px, corners 10, 14px words, a cell of `halves`: solid violet 600, or 500 in the text colour inside a
 * 1px box of the base border colour (a ghost button in the box, as the outline variant draws its border in its words' colour)
 */
export function footButton(id: string, words: string, variant: 'solid' | 'outline', extra: Json = {}): Json {
    const solid = variant === 'solid';
    const button: Json = {
        component: 'button',
        variant: solid ? 'solid' : 'ghost',
        tone: solid ? 'accent' : 'neutral',
        fill: true,
        _title: words,
        '@id': id,
        theme: {
            button: { radius: solid ? '10px' : '9px', font: { size: '14px', weight: solid ? '600' : '500' } },
            size: { control: { md: solid ? '44px' : '42px' } },
            ...(!solid && { color: { neutral: { base: INK.text } } })
        }
    };
    if (solid) return { ...button, ...extra };
    return box({ fill: 'transparent', border: INK.edge, radius: 10, padding: '0px' }, { button }, { direction: 'column', align: 'stretch', ...extra });
}

/** The foot: what is left of the panel, then the buttons 8px apart */
export function foot(buttons: Json, extra: Json = {}): Json {
    return { space: { ...SPACER }, buttons: halves(8, buttons, extra) };
}

/** A selected card: its type's words, its name and its line, the apps that use it, and Open */
export function selectionPanel(base: string, units: readonly Unit[]): Json {
    const S = `${base}.selection`;
    return head(
        {
            type: typeWords(S, { textRole: 'body', caps: true, theme: textTheme(KICKER) }),
            title: show(`${S}.title`, TITLE, { element: 'h2', '<-hidden': `${S}.titled` }),
            typeTitle: { ...typeWords(S, { textRole: 'body', element: 'h2', theme: textTheme(TITLE) }), '<-hidden': `${S}.notTitled` },
            line: lineOf(S, SUBTITLE, allPieces(units)),
            usedBy: flow(
                'row',
                0,
                {
                    label: say(m2En('m2.board.usedBy'), SUBTITLE),
                    sp: say(' ', SUBTITLE),
                    names: show(`${S}.usedBy`, { ...SUBTITLE, color: INK.teal })
                },
                { wrap: true, theme: textTheme(SUBTITLE), '<-hidden': `${S}.noUsedBy` }
            ),
            open: { ...footButton('openCard', m2En('m2.org.panel.open'), 'solid'), '<-hidden': `${S}.noHref` }
        },
        hiddenBy(`${base}.noSelection`)
    );
}

export { choice, countWord };
