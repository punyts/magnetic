// Magnetic's privacy page (`/privacy`): what Magnetic keeps about a person, why, who else sees it, and how to have it
// deleted, in plain words and readable without signing in, since a sign-in provider such as LinkedIn links to it. In
// English only, as it was. The server writes, from Magnetic's settings (statenet's startEdge.ts), the service's name into
// $.data.privacy.name and the values its texts fill in into $.data.privacy.values: `brand` (the service's name),
// `operator` (who runs it) and `email` (where privacy requests go). The page acts alone: the service's name beside the
// brand leaves for `/`.
import { brand, centred, field } from './pages.mjs';

const P = '$.data.privacy';
const RAISED = '$.raised.screens.home.children.page.children';

/** A paragraph that fills in the server's values */
const filled = (text, extra = {}) => ({ component: 'text', element: 'p', _text: text, '<-values': `${P}.values`, ...extra });
const heading = (text) => ({ component: 'text', textRole: 'heading', element: 'h2', _text: text });
const list = (text) => ({ component: 'markdown', profile: 'basic', _text: text });

export function privacyApp() {
    return {
        name: 'magnetic-privacy',
        languages: [],
        models: {
            'magnetic-privacypage': [field('name', 'string', 'Magnetic'), field('values', 'object', {})]
        },
        create: {
            name: 'magnetic-privacy',
            title: 'Privacy',
            data: { privacy: { model: 'magnetic-privacypage', scope: 'person' } },
            home: centred({
                // The way home, the service's name, sits beside the brand, so it stays on the same line on a phone
                brand: { ...brand(), children: { ...brand().children, home: { component: 'button', variant: 'ghost', size: 'sm', '<-_title': `${P}.name` } } },
                title: { component: 'text', textRole: 'title', element: 'h1', _text: 'Privacy' },
                intro: filled('{brand} is run by {operator}. This page says what it keeps about you, why, and who else sees it. Questions or requests: {email}.'),
                keep: heading('What we keep'),
                keepList: list(
                    [
                        '- **From your sign-in provider** (such as LinkedIn): your name, your email address, your profile picture, and an id the provider gives you for this service. Nothing else from your profile, and we never post for you.',
                        '- **What you make**: your apps, the data in them, the files you upload, your chats with the assistant, and the settings you choose.',
                        '- **What keeps the service working**: a sign-in cookie, the apps and data you share and who you share them with, what the assistant costs you, and server logs of requests and errors.',
                        '- **What you send us**: the bugs, comments and feature requests you send from the editor, with the app, the frame size and your browser; and the amounts and dates of what you pay for agent use (your card stays with the payment provider).'
                    ].join('\n')
                ),
                why: heading('Why'),
                whyText: filled(
                    'Only to run {brand} for you: to sign you in, keep your work, share it as you ask, keep the assistant within its spending limits, and find and fix problems. No advertising, no tracking cookies, and nothing is sold.'
                ),
                who: heading('Who else sees it'),
                whoList: list(
                    [
                        '- **The people you share with** see what you share with them, as you set it.',
                        '- **Anthropic** receives what you ask the assistant, with the parts of your app it needs to answer, to produce its reply.',
                        '- **Stripe**, the payment provider, handles what you pay for agent use, under its own privacy policy.',
                        "- **The hosting provider** stores the service's data and logs on our behalf.",
                        '- Anyone else only if the law requires it.'
                    ].join('\n')
                ),
                long: heading('How long'),
                longText: {
                    component: 'text',
                    element: 'p',
                    _text: 'Your account and work stay until you delete them or ask us to. Backups of the database are kept for up to 7 days and server logs for up to 30, so a deletion leaves them within that time.'
                },
                choices: heading('Your choices'),
                choicesText: filled(
                    "You can delete your apps at any time. To get a copy of what we keep about you, correct it, or delete your account and everything in it, write to {email}. You can also remove this service's access in your sign-in provider's settings."
                ),
                changed: { component: 'text', textRole: 'caption', muted: true, _text: 'Last changed 15 November 2026.' }
            })
        },
        logic: {
            'rules.home': { when: { path: `${RAISED}.brand.children.home.press` }, do: [{ command: 'navigate', target: '/' }] }
        },
        sample: { [P]: { name: 'Magnetic', values: { brand: 'Magnetic', operator: 'Example Operator', email: 'privacy@magnetic.example' } } }
    };
}
