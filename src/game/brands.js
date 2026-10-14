// Brand names, hand-kept.
//
// WordNet is a lexical database, so it has almost no trademarks — "dr pepper"
// and "lucozade" aren't words, they're products. But they're exactly what
// people shout at a prompt like "Food or Drink", so they're listed here.
// UK-weighted on purpose: Irn Bru and Ribena come up as readily as Coke does.
//
// Spelling variants are NOT needed here. Matching strips spaces, hyphens,
// periods and apostrophes, so "dr pepper", "dr. pepper" and "Dr-Pepper" all
// collapse to the same key, and near-misses are caught by the fuzzy pass.

export const brandCategories = {
    Food: [
        // soft drinks
        'coca-cola', 'coke', 'diet coke', 'coke zero', 'pepsi', 'diet pepsi', 'pepsi max',
        'dr pepper', 'doctor pepper', 'fanta', 'sprite', 'seven up', '7up', 'mountain dew',
        'irn bru', 'lucozade', 'ribena', 'tango', 'lilt', 'oasis', 'vimto', 'schweppes',
        'canada dry', 'san pellegrino', 'perrier', 'evian', 'volvic', 'buxton', 'highland spring',
        'sunny d', 'capri sun', 'innocent', 'tropicana', 'robinsons', 'squash',
        'red bull', 'monster', 'relentless', 'gatorade', 'powerade', 'lipton', 'snapple',
        'root beer', 'cream soda', 'ginger beer', 'cherryade', 'lemonade', 'limeade',
        // hot drinks
        'nescafe', 'nespresso', 'starbucks', 'costa', 'pret', 'tetley', 'pg tips',
        'yorkshire tea', 'twinings', 'horlicks', 'ovaltine', 'bovril',
        // chocolate and sweets
        'cadbury', 'dairy milk', 'galaxy', 'aero', 'wispa', 'twirl', 'flake', 'crunchie',
        'boost', 'picnic', 'double decker', 'curly wurly', 'freddo', 'toblerone', 'lindt',
        'milka', 'hershey', 'reeses', 'snickers', 'mars bar', 'bounty', 'twix', 'kitkat',
        'malteser', 'maltesers', 'smarties', 'rolo', 'quality street', 'roses', 'celebrations',
        'haribo', 'skittles', 'starburst', 'jelly baby', 'wine gum', 'werthers', 'polo',
        'mentos', 'tic tac', 'oreo', 'jaffa cake', 'penguin', 'club biscuit', 'hobnob',
        'digestive', 'rich tea', 'custard cream', 'bourbon biscuit', 'party ring',
        // crisps and snacks
        'walkers', 'doritos', 'pringles', 'monster munch', 'quavers', 'wotsits', 'skips',
        'hula hoops', 'frazzles', 'squares', 'mccoys', 'kettle chips', 'sensations',
        'twiglets', 'bombay mix', 'pom bear', 'nik naks', 'space raider',
        // cereal
        'weetabix', 'shreddies', 'cheerios', 'coco pops', 'rice krispies', 'frosties',
        'corn flakes', 'special k', 'crunchy nut', 'ready brek', 'alpen', 'muesli',
        // fast food and staples
        'mcdonalds', 'big mac', 'mcnugget', 'burger king', 'whopper', 'kfc', 'subway',
        'dominos', 'pizza hut', 'nandos', 'greggs', 'wagamama', 'five guys',
        'heinz', 'hellmanns', 'branston', 'marmite', 'nutella', 'philadelphia', 'lurpak',
        'flora', 'anchor', 'cathedral city', 'babybel', 'dairylea', 'primula',
        'birds eye', 'findus', 'quorn', 'linda mccartney', 'bisto', 'oxo', 'colmans',
        'tabasco', 'sriracha', 'encona', 'lea perrins', 'worcestershire sauce',
        'ben and jerrys', 'haagen dazs', 'magnum', 'cornetto', 'twister', 'calippo',
        'mr whippy', 'viennetta', 'angel delight', 'muller', 'yakult', 'actimel',
    ].join(','),
};
