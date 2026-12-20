// Magnetic's Agent use page (`/settings/billing`, docs/design/magnetic-payments.md): what a person has of agent use,
// the amounts they may add and their payments. The server writes them into $.data (statenet's
// src/edge/settings/BillingApp.ts, `billingData`) in the person's language, with the amounts and the notices filled
// in; the page acts alone: an amount leaves for the server's checkout page, which sends the person on to Stripe, and
// Check again loads the page again with the payment it waits for. The packs the library sells or leases are listed
// with how the person's workspace holds each, and a pack not held leaves for the buy page (`/library/buy`).
import { field, nodeAt, shownWhile } from './pages.mjs';
import { go, pageLogic, pressed, pressWrites, recordModel, saidAlerts, settingsScreen, text, whenThere } from './settingsPage.mjs';
import { BILLING_TEXTS, textOf } from './settingsTexts.mjs';

const B = '$.data.billing';
const t = (key) => textOf(BILLING_TEXTS, `billing.${key}`);

const MODEL = {
    'magnetic-billing': [
        text('notice'),
        text('error'),
        // The page that checks a payment again; empty when none waits
        text('pending'),
        text('firstOnly'),
        // True when agent use has a limit per person: the balance shows, and the amounts or why there are none
        field('limited', 'boolean', false),
        field('noLimit', 'boolean', false),
        field('canAdd', 'boolean', false),
        field('unavailable', 'boolean', false),
        text('included'),
        text('added'),
        text('used'),
        text('left'),
        // The page an amount's or a pack's press leaves for
        text('go'),
        // True when the library offers packs for sale or lease
        field('hasPacks', 'boolean', false)
    ],
    'magnetic-pack': recordModel(['id', 'title', 'price', 'status']),
    'magnetic-pack-offer': recordModel(['id', 'label', 'href']),
    'magnetic-top-up': recordModel(['id', 'label', 'href']),
    'magnetic-payment': recordModel(['id', 'date', 'what', 'amount'])
};

/** An amount with its label: the server writes it as text in dollars, which a stat would not show */
const amount = (label, value) => ({
    component: 'panel',
    padding: 'none',
    layout: { type: 'column', gap: 'none' },
    children: { label: { component: 'text', textRole: 'caption', muted: true, _text: label }, value: { component: 'text', textRole: 'title', '<-_text': `${B}.${value}` } }
});

function screen() {
    return settingsScreen(t('title'), t('back'), {
        intro: { component: 'text', muted: true, _text: t('intro') },
        ...saidAlerts(B),
        check: { component: 'button', variant: 'soft', size: 'sm', hidden: true, _title: t('checkAgain') },
        firstOnly: { component: 'alert', tone: 'info', '<-_text': `${B}.firstOnly`, hidden: true },
        noLimit: { component: 'text', muted: true, hidden: true, _text: t('noLimit') },
        balance: {
            component: 'panel',
            padding: 'none',
            hidden: true,
            layout: { type: 'grid', cols: 4, gap: 'md', collapseBelow: 'sm' },
            children: { included: amount(t('included'), 'included'), added: amount(t('added'), 'added'), used: amount(t('used'), 'used'), left: amount(t('left'), 'left') }
        },
        add: {
            component: 'panel',
            bordered: true,
            hidden: true,
            layout: { type: 'column', gap: 'sm' },
            children: { heading: { component: 'text', textRole: 'heading', _text: t('add') }, description: { component: 'text', textRole: 'caption', muted: true, _text: t('addHint') },
                amounts: {
                    component: 'list',
                    '<-items': '$.data.topUps',
                    overflow: 'visible',
                    rowHeight: 'md',
                    row: { component: 'button', variant: 'solid', '<-_title': '$row.label', on: pressWrites(`${B}.go`) }
                }
            }
        },
        unavailable: { component: 'alert', tone: 'info', hidden: true, _text: t('unavailable') },
        packs: {
            component: 'panel',
            bordered: true,
            hidden: true,
            layout: { type: 'column', gap: 'sm' },
            children: { heading: { component: 'text', textRole: 'heading', _text: t('packs') }, description: { component: 'text', textRole: 'caption', muted: true, _text: t('packsHint') },
                offered: {
                    component: 'table',
                    stackBelow: 'sm',
                    '<-items': '$.data.packs',
                    columns: {
                        title: { _title: t('column.pack'), field: 'title' },
                        price: { _title: t('column.price'), field: 'price' },
                        status: { _title: t('column.status'), field: 'status', align: 'end' }
                    }
                },
                buy: {
                    component: 'list',
                    '<-items': '$.data.packOffers',
                    overflow: 'visible',
                    rowHeight: 'md',
                    row: { component: 'button', variant: 'solid', '<-_title': '$row.label', on: pressWrites(`${B}.go`) }
                }
            }
        },
        history: { component: 'text', textRole: 'heading', element: 'h2', _text: t('history') },
        payments: {
            component: 'table',
            stackBelow: 'sm',
            '<-items': '$.data.payments',
            _empty: t('none'),
            columns: {
                date: { _title: t('column.date'), field: 'date' },
                what: { _title: t('column.what'), field: 'what' },
                amount: { _title: t('column.amount'), field: 'amount', align: 'end' }
            }
        }
    });
}

export function billingApp() {
    return {
        name: 'magnetic-billing',
        texts: BILLING_TEXTS,
        models: MODEL,
        create: {
            name: 'magnetic-billing',
            title: t('title'),
            data: {
                billing: { model: 'magnetic-billing', scope: 'person' },
                topUps: { model: 'magnetic-top-up', scope: 'person' },
                payments: { model: 'magnetic-payment', scope: 'person' },
                packs: { model: 'magnetic-pack', scope: 'person' },
                packOffers: { model: 'magnetic-pack-offer', scope: 'person' }
            },
            home: screen()
        },
        logic: {
            ...pageLogic(B, shownWhile),
            ...shownWhile('check', `${B}.pending`, nodeAt('check')),
            ...shownWhile('first-only', `${B}.firstOnly`, nodeAt('firstOnly')),
            ...shownWhile('no-limit', `${B}.noLimit`, nodeAt('noLimit')),
            ...shownWhile('balance', `${B}.limited`, nodeAt('balance')),
            ...shownWhile('add', `${B}.canAdd`, nodeAt('add')),
            ...shownWhile('unavailable', `${B}.unavailable`, nodeAt('unavailable')),
            ...shownWhile('packs', `${B}.hasPacks`, nodeAt('packs')),
            'rules.check': { when: { path: pressed('check') }, do: [go(`${B}.pending`)] },
            // An amount leaves for the server's checkout page, which sends the person on to Stripe
            ...whenThere('amount', `${B}.go`, go(`${B}.go`))
        },
        sample: {
            [B]: {
                notice: 'Thank you. Your payment is being confirmed: it shows here in a moment.',
                error: '',
                pending: '/settings/billing?paid=cs_test_1',
                firstOnly: 'The free $5.00 of agent use in this beta comes with its invite link.',
                limited: true,
                noLimit: false,
                canAdd: true,
                unavailable: false,
                included: '$5.00',
                added: '$10.00',
                used: '$5.50',
                left: '$9.50',
                hasPacks: true
            },
            '$.data.packs': {
                k0: { id: 'k0', title: 'Shop kit', price: '$9.00', status: 'For sale' },
                k1: { id: 'k1', title: 'Store photos', price: '$4.00 / month', status: 'Leased' }
            },
            '$.data.packOffers': {
                k0: { id: 'k0', label: 'Buy Shop kit for $9.00', href: '/library/buy?pack=library.bundle.common.shop.kit' }
            },
            '$.data.topUps': {
                a10: { id: 'a10', label: 'Add $10.00', href: '/settings/billing/pay?amount=10' },
                a25: { id: 'a25', label: 'Add $25.00', href: '/settings/billing/pay?amount=25' }
            },
            '$.data.payments': {
                p0: { id: 'p0', date: '2026-12-01', what: 'Payment', amount: '$10.00' },
                p1: { id: 'p1', date: '2026-12-02', what: 'Given by Magnetic', amount: '$3.00' }
            }
        }
    };
}
