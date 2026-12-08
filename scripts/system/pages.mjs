// What Magnetic's seeded pages share: the theme, the brand at the top of a page and the centred column a page sits in.
import { readFileSync } from 'node:fs';

/** The theme of Magnetic's pages */
export const THEME = 'magnetic';

/** Magnetic's logo (scripts/system/logo.svg, the same as Magnetic's brand/logo.svg) as an image source */
const LOGO = `data:image/svg+xml;base64,${readFileSync(new URL('./logo.svg', import.meta.url)).toString('base64')}`;

/** The `clean` preset with Magnetic's colours, shadow, corners and words, light and in its dark overlay */
export const THEME_TOKENS = {
    light: {
        'color.surface.base': '#ffffff',
        'color.surface.raised': '#ffffff',
        'color.surface.overlay': '#ffffff',
        'color.surface.sunken': '#f3f4f7',
        'color.text.base': '#1b1d22',
        'color.text.muted': '#5d6470',
        'color.border.base': '#d9dce2',
        'color.accent.base': '#3047d8',
        'color.accent.soft': '#e6e9fb',
        'color.accent.on': '#ffffff',
        'elevation.raised.shadow': '0 2px 6px rgba(20, 24, 40, 0.08), 0 8px 24px rgba(20, 24, 40, 0.1)',
        'radius.lg': '12px',
        'radius.md': '8px',
        'panel.radius': '{radius.lg}',
        'text.label.weight': '{font.weight.regular}',
        'text.heading.size': '{font.size.3}',
        'text.heading.weight': '{font.weight.bold}'
    },
    dark: {
        'color.surface.base': '#15171c',
        'color.surface.raised': '#15171c',
        'color.surface.overlay': '#15171c',
        'color.surface.sunken': '#1e2128',
        'color.text.base': '#e8eaee',
        'color.text.muted': '#a2a8b3',
        'color.border.base': '#343842',
        'color.accent.base': '#8c9cff',
        'color.accent.soft': '#262b47',
        'color.accent.on': '#15171c',
        'elevation.raised.shadow': '0 2px 6px rgba(0, 0, 0, 0.35), 0 8px 24px rgba(0, 0, 0, 0.35)'
    }
};

/** Magnetic's name with its logo, as the top of a page */
export function brand() {
    return {
        component: 'panel',
        padding: 'none',
        layout: { type: 'row', gap: 'sm', align: 'center' },
        children: {
            logo: { component: 'image', src: LOGO, decorative: true, ratio: '1:1', fit: 'contain', placement: { height: '40px' } },
            name: { component: 'text', textRole: 'display', placement: { grow: 1 }, _text: 'Magnetic' }
        }
    };
}

/** A centred column of a page: six of twelve columns, the whole width on a phone */
export function centred(children) {
    return {
        component: 'panel',
        padding: 'lg',
        layout: { type: 'grid', cols: 12, collapseBelow: 'md' },
        children: { page: { component: 'panel', padding: 'none', placement: { col: 4, span: 6 }, layout: { type: 'column', gap: 'lg' }, children } }
    };
}

/** A model field with its default, as `ui_model_write` takes it */
export const field = (name, type, value) => ({ op: 'set', field: name, type, default: value });

/**
 * The rules that follow a request effect `name` of a page's data `at`: its answer's `next` is the page to go to, and its
 * error is shown as the page's error
 */
export function answered(name, at) {
    return {
        [`rules.${name}-next`]: { when: { path: `${at}.${name}.value.next`, if: '!empty($trigger)' }, do: [{ command: 'navigate', target: `${at}.${name}.value.next` }] },
        [`rules.${name}-error`]: {
            when: { path: `${at}.${name}.error`, if: '!empty($trigger)' },
            do: [{ command: 'set', target: `${at}.error`, value: '{{ $trigger.reason }}' }]
        }
    };
}

/** A request effect of a page's data `at`: a `POST` of `${at}.${name}.request` to `route` */
export function posted(name, at, route) {
    return {
        [`effects.${name}`]: {
            request: `${at}.${name}.request`,
            method: 'POST',
            route,
            status: `${at}.${name}.status`,
            value: `${at}.${name}.value`,
            error: `${at}.${name}.error`
        }
    };
}

/** The state path of a node of a page's home screen, from its keys below the centred column */
export const nodeAt = (...keys) => `$.screens.home.children.page${keys.map((key) => `.children.${key}`).join('')}`;

/**
 * A rule that shows a node only while a value of the data is there (an empty text, map or `false` hides it). A link
 * cannot negate or test for empty, so the rule derives `hidden`, at start (`onLoad`) and on each change; where the
 * data holds the hiding sense itself (a card's `own` or `answered`), the node links `<-hidden` instead
 */
export function shownWhile(name, path, node) {
    return { [`rules.show-${name}`]: { when: { path }, onLoad: true, do: [{ command: 'set', target: `${node}.hidden`, value: '{{ empty($trigger) || $trigger == false }}' }] } };
}
