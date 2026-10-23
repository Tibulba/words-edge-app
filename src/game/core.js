/*
 * The well-known core a card is built from (engine.js, coreFor) is the first
 * CORE_N of a category's curated list, plus `moreCore`, minus `notCore`.
 *
 * moreCore: extra words everyone knows, to give a category more fair cards.
 * They are also accepted answers.
 */
export const moreCore = {
    Animals: [
        'squirrel', 'hedgehog', 'kangaroo', 'crocodile', 'alligator', 'penguin', 'octopus', 'dolphin', 'camel', 'owl',
        'gorilla', 'chimpanzee', 'cheetah', 'leopard', 'jaguar', 'panther', 'rhino', 'rhinoceros', 'hippopotamus', 'polar bear',
        'grizzly bear', 'otter', 'beaver', 'badger', 'raccoon', 'skunk', 'mole', 'hamster', 'guinea pig', 'ferret',
        'rat', 'bat', 'donkey', 'llama', 'alpaca', 'reindeer', 'moose', 'elk', 'bison', 'buffalo',
        'antelope', 'gazelle', 'hyena', 'meerkat', 'sloth', 'lemur', 'orangutan', 'baboon', 'koala', 'wombat',
        'platypus', 'armadillo', 'porcupine', 'tortoise', 'turtle', 'lizard', 'iguana', 'chameleon', 'gecko', 'cobra',
        'python', 'toad', 'newt', 'seal', 'sea lion', 'walrus', 'jellyfish', 'starfish', 'crab', 'lobster',
        'squid', 'snail', 'slug', 'worm', 'butterfly', 'moth', 'beetle', 'ladybird', 'ladybug', 'wasp',
        'dragonfly', 'grasshopper', 'scorpion', 'parrot', 'flamingo', 'ostrich', 'peacock', 'swan', 'goose', 'turkey',
        'pigeon', 'crow', 'robin', 'hawk', 'falcon', 'vulture', 'seagull', 'puffin', 'toucan', 'hummingbird',
        'emu', 'yak', 'goldfish', 'salmon', 'tuna', 'orca', 'walrus', 'narwhal', 'panda', 'red panda',
        'snow leopard', 'tapir', 'warthog', 'mongoose', 'weasel', 'stoat', 'hare', 'chinchilla', 'capybara', 'anteater',
    ],
    Birds: ['robin', 'sparrow', 'blackbird', 'blue tit', 'magpie', 'crow', 'raven', 'pigeon', 'dove', 'seagull', 'swan', 'goose', 'duck', 'owl', 'hawk', 'falcon', 'eagle', 'vulture', 'parrot', 'budgie', 'canary', 'flamingo', 'penguin', 'ostrich', 'emu', 'peacock', 'turkey', 'chicken', 'toucan', 'hummingbird', 'kingfisher', 'woodpecker', 'puffin', 'pelican', 'heron', 'stork', 'swallow', 'starling', 'wren', 'kiwi'],
    Fish: ['salmon', 'tuna', 'cod', 'haddock', 'trout', 'goldfish', 'shark', 'clownfish', 'swordfish', 'catfish', 'mackerel', 'sardine', 'anchovy', 'herring', 'carp', 'pike', 'eel', 'stingray', 'piranha', 'pufferfish', 'seahorse', 'angelfish', 'guppy', 'koi', 'plaice', 'sole', 'halibut', 'barracuda', 'marlin', 'bass'],
    Insects: ['ant', 'bee', 'wasp', 'fly', 'mosquito', 'butterfly', 'moth', 'beetle', 'ladybird', 'ladybug', 'dragonfly', 'grasshopper', 'cricket', 'cockroach', 'termite', 'flea', 'louse', 'caterpillar', 'hornet', 'bumblebee', 'firefly', 'stick insect', 'earwig', 'aphid', 'gnat', 'midge', 'locust', 'mantis', 'praying mantis', 'weevil'],
    Reptiles: ['snake', 'lizard', 'crocodile', 'alligator', 'turtle', 'tortoise', 'gecko', 'iguana', 'chameleon', 'cobra', 'python', 'anaconda', 'rattlesnake', 'viper', 'boa', 'adder', 'komodo dragon', 'monitor lizard', 'skink', 'terrapin', 'caiman', 'gharial', 'tuatara', 'gila monster', 'mamba'],
    Vegetables: [
        'potato', 'carrot', 'onion', 'garlic', 'broccoli', 'lettuce', 'spinach', 'cucumber', 'pea', 'peas', 'cabbage', 'celery', 'cauliflower', 'courgette', 'zucchini', 'aubergine', 'eggplant',
        'pumpkin', 'squash', 'leek', 'radish', 'turnip', 'parsnip', 'beetroot', 'beet', 'swede', 'kale', 'asparagus', 'artichoke', 'sprout', 'sprouts', 'okra', 'shallot',
        'chilli', 'chili', 'pepper', 'bean', 'beans', 'lentil', 'chickpea', 'sweetcorn', 'corn', 'yam', 'cassava', 'ginger', 'fennel', 'watercress', 'rocket', 'arugula', 'chard',
        'pak choi', 'bok choy', 'edamame', 'tomato', 'avocado', 'olive', 'mushroom', 'gherkin', 'pickle', 'rhubarb', 'endive', 'chicory', 'kohlrabi', 'celeriac', 'butternut',
    ],
    Fruit: [
        'apple', 'banana', 'orange', 'grape', 'lemon', 'lime', 'peach', 'pear', 'cherry', 'mango', 'plum', 'kiwi', 'melon', 'coconut', 'fig', 'date', 'apricot',
        'strawberry', 'raspberry', 'blueberry', 'blackberry', 'cranberry', 'gooseberry', 'redcurrant', 'blackcurrant', 'pineapple', 'watermelon', 'papaya', 'passionfruit', 'guava', 'lychee',
        'pomegranate', 'grapefruit', 'tangerine', 'clementine', 'satsuma', 'mandarin', 'nectarine', 'avocado', 'tomato', 'olive', 'persimmon', 'quince', 'rhubarb', 'starfruit',
        'dragonfruit', 'durian', 'jackfruit', 'kumquat', 'mulberry', 'elderberry', 'raisin', 'sultana', 'prune', 'cantaloupe', 'honeydew', 'plantain', 'damson', 'cherimoya', 'rambutan',
    ],
    Flowers: [
        'rose', 'tulip', 'daisy', 'lily', 'sunflower', 'daffodil', 'orchid', 'poppy', 'lavender', 'violet', 'iris', 'carnation', 'lotus', 'dandelion', 'bluebell', 'buttercup',
        'snowdrop', 'crocus', 'hyacinth', 'peony', 'magnolia', 'jasmine', 'marigold', 'pansy', 'petunia', 'geranium', 'begonia', 'dahlia', 'chrysanthemum', 'hydrangea',
        'azalea', 'camellia', 'gardenia', 'hibiscus', 'honeysuckle', 'foxglove', 'primrose', 'cornflower', 'forget-me-not', 'lilac', 'wisteria', 'clematis', 'freesia', 'gerbera',
        'lupin', 'sweet pea', 'zinnia', 'aster', 'anemone', 'heather', 'thistle', 'bougainvillea', 'fuchsia', 'cosmos', 'snapdragon', 'gladiolus', 'amaryllis', 'poinsettia',
    ],
    Trees: [
        'oak', 'pine', 'birch', 'maple', 'willow', 'elm', 'ash', 'beech', 'fir', 'spruce', 'cedar', 'yew', 'palm', 'apple', 'cherry', 'olive', 'chestnut', 'walnut', 'redwood',
        'sequoia', 'baobab', 'bamboo', 'eucalyptus', 'cypress', 'holly', 'hazel', 'poplar', 'sycamore', 'larch', 'alder', 'rowan', 'hawthorn', 'magnolia', 'acacia', 'banyan',
        'mahogany', 'teak', 'ebony', 'juniper', 'lime', 'linden', 'aspen', 'plane', 'cork', 'fig', 'mango', 'lemon', 'orange', 'pear', 'plum', 'monkey puzzle', 'christmas tree',
    ],
    Herbs: [
        'basil', 'mint', 'parsley', 'thyme', 'rosemary', 'sage', 'oregano', 'dill', 'chives', 'coriander', 'cilantro', 'tarragon', 'bay', 'lemongrass', 'fennel',
        'salt', 'pepper', 'cinnamon', 'nutmeg', 'ginger', 'garlic', 'turmeric', 'cumin', 'paprika', 'chilli', 'chili', 'cayenne', 'cloves', 'cardamom', 'saffron', 'vanilla',
        'mustard', 'curry', 'allspice', 'anise', 'star anise', 'caraway', 'fenugreek', 'sumac', 'juniper', 'horseradish', 'wasabi', 'marjoram', 'lavender', 'chamomile',
    ],
    Plants: [
        'cactus', 'fern', 'moss', 'ivy', 'bamboo', 'grass', 'weed', 'nettle', 'thistle', 'clover', 'shamrock', 'aloe', 'aloe vera', 'succulent', 'bonsai', 'palm', 'vine',
        'seaweed', 'algae', 'lichen', 'reed', 'rush', 'heather', 'gorse', 'bracken', 'dandelion', 'daisy', 'rose', 'tulip', 'sunflower', 'lily', 'orchid', 'lavender',
        'mint', 'basil', 'herb', 'bush', 'shrub', 'hedge', 'tree', 'flower', 'mushroom', 'monstera', 'pothos', 'spider plant', 'snake plant', 'rubber plant', 'peace lily',
        'venus flytrap', 'ficus', 'yucca', 'agave', 'mistletoe', 'holly', 'poison ivy', 'bluebell', 'poppy', 'tomato', 'potato', 'wheat', 'rice', 'corn', 'cotton', 'hemp',
        'tea', 'coffee', 'cocoa', 'sugarcane', 'tobacco', 'kelp', 'water lily', 'lotus', 'hops', 'barley', 'oats', 'flax', 'lettuce', 'cabbage', 'carrot', 'strawberry',
    ],
    Dogs: ['labrador', 'poodle', 'beagle', 'bulldog', 'boxer', 'pug', 'chihuahua', 'dachshund', 'husky', 'collie', 'spaniel', 'terrier', 'greyhound', 'whippet', 'rottweiler', 'dalmatian', 'corgi', 'shih tzu', 'pomeranian', 'doberman', 'great dane', 'golden retriever', 'german shepherd', 'labradoodle', 'cockapoo', 'jack russell', 'staffie', 'border collie', 'saint bernard', 'mastiff', 'malamute', 'samoyed', 'akita', 'shiba inu', 'french bulldog', 'yorkie', 'schnauzer', 'basset hound', 'bloodhound', 'sheepdog'],
};

/*
 * notCore: words the game ACCEPTS but never builds a card around - real
 * answers, but not ones a player can be expected to reach for. They still
 * count as right when a player types them.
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
