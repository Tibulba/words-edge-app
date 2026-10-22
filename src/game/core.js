/*
 * Words the game ACCEPTS but never builds a card around: real answers, but not
 * ones a player can be expected to reach for. A card's well-known core is the
 * first CORE_N of its category's curated list (engine.js, coreFor) minus these.
 * They still count as right when a player types them.
 */
export const notCore = {
    Shoes: ['mule', 'mules', 'espadrille', 'plimsoll', 'plimsolls', 'galosh', 'galoshes', 'oxford', 'oxfords', 'pump', 'pumps', 'flat', 'flats', 'welly'],
    Shops: ['auchan', 'leclerc', 'edeka', 'rewe', 'kaufland', 'netto', 'penny', 'mercadona', 'jumbo', 'delhaize', 'colruyt', 'billa', 'biedronka', 'zabka', 'profi', 'kroger', 'ocado'],
    Airlines: ['tarom', 'aegean', 'pegasus', 'airbaltic', 'play', 'ita', 'lot', 'sas', 'austrian', 'finnair', 'vueling', 'wizzair', 'tap', 'alitalia'],
    Social: ['xing', 'kakao', 'kakaotalk', 'kuaishou', 'douyin', 'weibo', 'orkut', 'bebo', 'vkontakte', 'line', 'vsco', 'mastodon', 'periscope', 'clubhouse', 'nextdoor', 'meetup', 'goodreads', 'flickr', 'strava', 'wechat', 'quora', 'myspace', 'google+'],
    Programming: ['ocaml', 'racket', 'scheme', 'clojure', 'erlang', 'elixir', 'haskell', 'julia', 'scala', 'perl', 'matlab', 'groovy', 'lua', 'delphi', 'pascal', 'ada', 'prolog', 'smalltalk', 'asm', 'vba', 'csharp', 'golang', 'dart', 'lisp'],
    MartialArts: ['iaido', 'kyudo', 'sambo', 'hapkido', 'sanda', 'kali', 'eskrima', 'arnis', 'silat', 'savate', 'lethwei', 'bokator', 'bujinkan', 'kenjutsu', 'kyokushin', 'shotokan', 'wushu', 'bjj'],
    Gods: ['hestia', 'eos', 'selene', 'rhea', 'cronus', 'kronos', 'vesta', 'janus', 'ceres', 'helios', 'gaia', 'eros', 'nike', 'demeter'],
    Painters: ['giotto', 'holbein', 'durer', 'hogarth', 'whistler', 'sargent', 'schiele', 'bruegel', 'bosch', 'titian', 'velazquez', 'manet', 'degas', 'miro'],
    Composers: ['purcell', 'britten', 'reich', 'part', 'glass', 'holst', 'sibelius', 'satie', 'grieg', 'dvorak', 'elgar', 'haydn', 'schumann', 'liszt', 'prokofiev', 'copland', 'einaudi', 'zimmer'],
    Scientists: ['dirac', 'fermi', 'avogadro', 'ampere', 'volta', 'ohm', 'joule', 'celsius', 'boyle', 'hooke', 'lavoisier', 'dalton', 'thomson', 'planck', 'bohr', 'kelvin', 'watt', 'mendel', 'maxwell', 'faraday'],
    Elements: ['beryllium', 'scandium', 'vanadium', 'gallium', 'germanium', 'selenium', 'bromine', 'rubidium', 'strontium', 'yttrium', 'zirconium', 'niobium', 'manganese', 'chromium', 'boron', 'argon', 'krypton'],
    Dinosaurs: ['troodon', 'eoraptor', 'baryonyx', 'oviraptor'],
    Coffee: ['v60', 'chemex', 'ristretto', 'lungo', 'doppio', 'piccolo', 'drip', 'filter', 'cafetiere', 'aeropress', 'cortado', 'affogato'],
    Cocktails: ['sazerac', 'gimlet', 'sidecar', 'paloma', 'zombie', 'hurricane', 'cosmo'],
    Cereals: ['oatibix', 'krave', 'kix', 'chex', 'trix', 'wheaties', 'alpen', 'nesquik'],
    Holidays: ['vaisakhi', 'songkran', 'nowruz', 'chanukah', 'carnival'],
    Candy: ['praline', 'bonbon', 'humbug', 'nougat', 'rock', 'lolly', 'liquorice'],
    Sauces: ['hoisin', 'tzatziki', 'branston', 'balsamic', 'chutney', 'relish', 'dijon', 'teriyaki'],
    Beers: ['kirin', 'sapporo', 'tsingtao', 'cobra', 'estrella', 'moretti', 'porter', 'bitter', 'pilsner', 'sol', 'modelo', 'miller', 'bud'],
    Football: ['boro', 'luton', 'ipswich', 'burnley', 'brentford', 'watford', 'norwich', 'stoke'],
    SportsBrands: ['diadora', 'ellesse', 'saucony', 'brooks', 'mizuno', 'salomon', 'merrell', 'arcteryx', 'berghaus', 'rab', 'mammut', 'arena', 'tyr', 'zoggs', 'slazenger', 'babolat', 'hoka', 'champion', 'kappa'],
    CarBrands: ['lancia', 'cupra', 'saab', 'genesis', 'opel', 'seat', 'lotus', 'bugatti'],
    Snacks: ['flapjack', 'jerky', 'wotsits', 'babybel', 'crumpet'],
    Breakfast: ['crumpet', 'crumpets', 'muesli', 'marmalade', 'omelet', 'yoghurt'],
};
