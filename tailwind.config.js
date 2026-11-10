/** @type {import('tailwindcss').Config} */
export default {
    content: ['./index.html', './src/**/*.{js,jsx}'],
    theme: {
        extend: {
            colors: {
                background: '#000000', surface: '#111111', surfaceLight: '#1A1A1A',
                accent: '#D43C1D', accentDark: '#8A1F0D', textPrimary: '#EAEAEA', textSecondary: '#8d8d8d',
            },
            /*
             * Two pixel faces. VT323 - a terminal's letters, one pixel of stroke to five of x-height - sets
             * everything that is read: headlines, the card, what is typed, the running text. Silkscreen sets
             * the small capital labels. VT323 is drawn 12.5 pixels to the em, so it is only sharp at sizes
             * that make a whole (or half) pixel of each of them: the named sizes below are that ladder
             * (18.75px is a 1.5px pixel, 25px a 2px one, 37.5px a 3px one). It runs small for its size, so
             * each step is about a fifth up on Tailwind's own.
             */
            fontFamily: {
                heading: ['"VT323"', '"Courier New"', 'monospace'],
                data: ['"Silkscreen"', '"Courier New"', 'monospace'],
            },
            fontSize: {
                xs: ['18.75px', '25px'],
                sm: ['18.75px', '25px'],
                base: ['18.75px', '25px'],
                lg: ['25px', '30px'],
                xl: ['25px', '30px'],
                '2xl': ['31.25px', '35px'],
                '3xl': ['37.5px', '40px'],
                '4xl': ['50px', '50px'],
                '5xl': ['62.5px', '1'],
                '6xl': ['75px', '1'],
                '7xl': ['87.5px', '1'],
                '8xl': ['112.5px', '1'],
            },
            // a pixel face is spaced in whole pixels: the tightened headline tracking would smear it
            letterSpacing: { tight: '0em', tighter: '0em' },
            // and its lines sit on whole pixels at the 18.75px reading size (25px, 30px)
            lineHeight: { snug: '1.3333', relaxed: '1.6' },
        },
    },
    plugins: [],
};
