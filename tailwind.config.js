/** @type {import('tailwindcss').Config} */
export default {
    content: ['./index.html', './src/**/*.{js,jsx}'],
    theme: {
        extend: {
            colors: {
                background: '#050505', surface: '#111111', surfaceLight: '#1A1A1A',
                accent: '#D43C1D', accentDark: '#8A1F0D', textPrimary: '#EAEAEA', textSecondary: '#8d8d8d',
            },
            fontFamily: {
                heading: ['"Space Grotesk"', 'sans-serif'],
                data: ['"Silkscreen"', '"Courier New"', 'monospace'],
            },
        },
    },
    plugins: [],
};
