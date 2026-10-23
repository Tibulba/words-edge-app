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
    Sports: [
        'football', 'soccer', 'rugby', 'cricket', 'tennis', 'golf', 'basketball', 'baseball', 'hockey', 'netball', 'volleyball', 'handball', 'swimming', 'diving', 'athletics', 'running', 'marathon',
        'cycling', 'rowing', 'sailing', 'surfing', 'skiing', 'snowboarding', 'skating', 'curling', 'boxing', 'wrestling', 'judo', 'karate', 'taekwondo', 'fencing', 'archery', 'shooting',
        'polo', 'gymnastics', 'climbing', 'skateboarding', 'badminton', 'squash', 'padel', 'pickleball', 'lacrosse', 'darts', 'snooker', 'pool', 'bowling', 'bowls', 'croquet', 'rounders',
        'dodgeball', 'triathlon', 'canoeing', 'kayaking', 'weightlifting', 'bmx', 'motocross', 'rally', 'nascar', 'hurling', 'softball', 'cheerleading', 'trampolining', 'kickboxing', 'sumo',
        'mma', 'bobsleigh', 'luge', 'biathlon', 'decathlon', 'javelin', 'discus', 'hurdles', 'sprinting', 'frisbee', 'fishing', 'equestrian', 'showjumping', 'dressage', 'parkour', 'yoga',
    ],
    // the thin categories, grown with names and things most people know
    Cereals: ['cornflakes', 'weetabix', 'cheerios', 'shreddies', 'frosties', 'granola', 'muesli', 'porridge', 'oats', 'bran', 'krispies', 'coco pops', 'special k', 'shredded wheat', 'lucky charms', 'froot loops', 'crunchy nut', 'oatmeal', 'cocoa puffs', 'golden grahams', 'ready brek', 'rice krispies'],
    Coffee: ['latte', 'espresso', 'cappuccino', 'americano', 'mocha', 'macchiato', 'decaf', 'instant', 'flat white', 'iced', 'black', 'frappe', 'frappuccino', 'filter', 'cortado', 'affogato', 'irish coffee', 'cold brew', 'chai', 'chai latte'],
    Cocktails: ['mojito', 'margarita', 'martini', 'daiquiri', 'negroni', 'cosmopolitan', 'manhattan', 'mimosa', 'bellini', 'spritz', 'sangria', 'pimms', 'pina colada', 'punch', 'eggnog', 'screwdriver', 'snowball', 'shandy', 'gimlet', 'paloma', 'mai tai', 'caipirinha', 'bloody mary', 'old fashioned', 'white russian', 'tom collins', 'mule', 'moscow mule', 'sour', 'whiskey sour', 'kir', 'toddy', 'hot toddy'],
    Holidays: ['christmas', 'easter', 'halloween', 'diwali', 'hanukkah', 'eid', 'ramadan', 'passover', 'holi', 'kwanzaa', 'thanksgiving', 'birthday', 'anniversary', 'carnival', 'oktoberfest', 'valentines', 'new year', 'pride', 'prom', 'wedding', 'graduation', 'hogmanay', 'advent', 'lent', 'pentecost', 'epiphany', 'solstice', 'equinox', 'midsummer', 'yule', 'samhain', 'mardi gras', 'glastonbury', 'coachella', 'olympics', 'eurovision'],
    MartialArts: ['karate', 'judo', 'taekwondo', 'kung fu', 'jiu jitsu', 'aikido', 'kendo', 'sumo', 'boxing', 'kickboxing', 'wrestling', 'mma', 'capoeira', 'muay thai', 'tai chi', 'krav maga', 'fencing', 'ninjutsu', 'wing chun', 'shaolin'],
    Programming: ['python', 'java', 'javascript', 'typescript', 'html', 'css', 'sql', 'php', 'ruby', 'swift', 'kotlin', 'rust', 'go', 'c', 'c++', 'c#', 'basic', 'cobol', 'fortran', 'scratch', 'bash', 'r', 'assembly'],
    Airlines: ['ryanair', 'easyjet', 'jet2', 'tui', 'virgin', 'emirates', 'qatar', 'etihad', 'lufthansa', 'klm', 'iberia', 'delta', 'united', 'american', 'southwest', 'jetblue', 'qantas', 'singapore', 'cathay', 'turkish', 'swiss', 'norwegian', 'wizz', 'aer lingus', 'air france', 'british airways', 'air canada', 'air india', 'aeroflot', 'icelandair', 'ana', 'jal', 'korean air'],
    Scientists: ['newton', 'einstein', 'darwin', 'galileo', 'tesla', 'edison', 'curie', 'hawking', 'pasteur', 'copernicus', 'kepler', 'faraday', 'archimedes', 'pythagoras', 'aristotle', 'euclid', 'turing', 'lovelace', 'feynman', 'mendel', 'mendeleev', 'franklin', 'bell', 'fleming', 'sagan', 'attenborough', 'goodall', 'freud', 'oppenheimer', 'nobel', 'hubble', 'watson', 'crick', 'dalton', 'bohr', 'planck', 'kelvin'],
    Sauces: ['ketchup', 'mayo', 'mayonnaise', 'mustard', 'bbq', 'gravy', 'salsa', 'pesto', 'soy', 'sriracha', 'tabasco', 'ranch', 'hummus', 'guacamole', 'vinegar', 'chutney', 'relish', 'pickle', 'brown sauce', 'hot sauce', 'curry', 'honey', 'syrup', 'custard', 'aioli', 'tartare', 'teriyaki', 'hoisin', 'marinara', 'alfredo', 'carbonara', 'bolognese', 'satay', 'wasabi', 'horseradish', 'mint sauce', 'apple sauce', 'cranberry', 'dip', 'dressing', 'jam', 'marmite', 'nutella', 'butter'],
    SportsBrands: ['nike', 'adidas', 'puma', 'reebok', 'umbro', 'asics', 'new balance', 'under armour', 'lululemon', 'gymshark', 'fila', 'kappa', 'lacoste', 'converse', 'vans', 'speedo', 'wilson', 'slazenger', 'dunlop', 'head', 'yonex', 'callaway', 'titleist', 'oakley', 'everlast', 'lonsdale', 'champion', 'columbia', 'patagonia', 'north face', 'the north face', 'decathlon', 'jordan', 'hoka', 'salomon', 'mizuno', 'brooks', 'ellesse', 'diadora', 'spalding'],
    Shoes: ['boot', 'sandal', 'trainer', 'sneaker', 'heel', 'loafer', 'slipper', 'clog', 'wellie', 'wellies', 'moccasin', 'stiletto', 'wedge', 'crocs', 'converse', 'vans', 'brogue', 'flip flop', 'flip flops', 'ballet shoe', 'skate', 'football boot', 'cleat', 'cleats', 'birkenstock', 'uggs', 'ugg', 'timberland', 'doc martens', 'slider', 'sliders', 'espadrilles', 'plimsoll'],
    Gods: ['zeus', 'hera', 'poseidon', 'hades', 'athena', 'apollo', 'artemis', 'ares', 'aphrodite', 'hermes', 'dionysus', 'jupiter', 'juno', 'neptune', 'pluto', 'mars', 'venus', 'mercury', 'cupid', 'odin', 'thor', 'loki', 'freya', 'ra', 'osiris', 'isis', 'horus', 'anubis', 'shiva', 'vishnu', 'brahma', 'ganesh', 'kali', 'krishna', 'pan', 'atlas', 'prometheus'],
    Painters: ['picasso', 'davinci', 'da vinci', 'leonardo', 'leonardo da vinci', 'leonardo davinci', 'van gogh', 'vangogh', 'monet', 'michelangelo', 'rembrandt', 'dali', 'warhol', 'banksy', 'kahlo', 'frida', 'matisse', 'renoir', 'cezanne', 'turner', 'constable', 'vermeer', 'raphael', 'klimt', 'munch', 'pollock', 'hockney', 'magritte', 'botticelli', 'caravaggio', 'gauguin', 'lowry', 'bob ross', 'hopper'],
    Elements: ['hydrogen', 'helium', 'oxygen', 'carbon', 'nitrogen', 'iron', 'gold', 'silver', 'copper', 'lead', 'tin', 'zinc', 'aluminium', 'aluminum', 'uranium', 'plutonium', 'neon', 'sodium', 'calcium', 'potassium', 'mercury', 'platinum', 'nickel', 'titanium', 'chlorine', 'fluorine', 'iodine', 'radium', 'lithium', 'magnesium', 'silicon', 'sulphur', 'sulfur', 'cobalt', 'argon', 'arsenic', 'tungsten', 'chromium'],
    Composers: ['mozart', 'beethoven', 'bach', 'chopin', 'vivaldi', 'tchaikovsky', 'handel', 'wagner', 'verdi', 'puccini', 'strauss', 'brahms', 'debussy', 'schubert', 'elgar', 'holst', 'gershwin', 'zimmer', 'john williams', 'williams', 'morricone', 'einaudi', 'rachmaninoff', 'stravinsky', 'haydn', 'liszt', 'mahler', 'grieg', 'rossini', 'ravel'],
};

// Knowledge categories in two levels. The everyday card is built only from
// these household names - the ones almost anyone could reach for. The fuller
// lists above (moreCore) are the hard level, dealt only late in a long run.
export const famousCore = {
    Painters: ['picasso', 'davinci', 'da vinci', 'leonardo', 'van gogh', 'vangogh', 'monet', 'michelangelo', 'rembrandt', 'dali', 'warhol', 'banksy', 'kahlo', 'frida', 'matisse', 'raphael', 'munch', 'bob ross'],
    Scientists: ['einstein', 'newton', 'darwin', 'galileo', 'tesla', 'edison', 'curie', 'hawking', 'pasteur', 'archimedes', 'pythagoras', 'aristotle', 'freud', 'nobel', 'oppenheimer', 'attenborough', 'turing', 'franklin', 'bell'],
    Composers: ['mozart', 'beethoven', 'bach', 'chopin', 'vivaldi', 'tchaikovsky', 'handel', 'wagner', 'strauss', 'verdi', 'puccini', 'zimmer', 'williams', 'brahms', 'gershwin'],
    Gods: ['zeus', 'hera', 'poseidon', 'hades', 'athena', 'apollo', 'aphrodite', 'hermes', 'ares', 'jupiter', 'neptune', 'mars', 'venus', 'mercury', 'pluto', 'cupid', 'odin', 'thor', 'loki', 'ra', 'anubis', 'shiva', 'vishnu', 'ganesh', 'atlas'],
    Elements: ['hydrogen', 'helium', 'oxygen', 'carbon', 'nitrogen', 'iron', 'gold', 'silver', 'copper', 'lead', 'tin', 'zinc', 'aluminium', 'aluminum', 'uranium', 'neon', 'sodium', 'calcium', 'mercury', 'platinum', 'nickel', 'titanium', 'chlorine', 'iodine'],
    Programming: ['python', 'java', 'javascript', 'html', 'css', 'sql', 'php', 'ruby', 'swift', 'scratch', 'basic', 'c++', 'rust', 'kotlin', 'typescript'],
    MartialArts: ['karate', 'judo', 'taekwondo', 'kung fu', 'boxing', 'kickboxing', 'wrestling', 'mma', 'sumo', 'fencing', 'capoeira', 'aikido', 'kendo', 'ninjutsu'],
    Airlines: ['ryanair', 'easyjet', 'jet2', 'tui', 'virgin', 'emirates', 'qatar', 'lufthansa', 'klm', 'delta', 'united', 'american', 'qantas', 'iberia', 'wizz', 'southwest', 'jetblue', 'etihad', 'turkish'],
};

// The same, for the "something ..." and "found in ..." cards: well-known words
// added to a tag's core, and accepted for that tag.
export const moreCoreTags = {
    red: ['apple', 'strawberry', 'tomato', 'cherry', 'blood', 'rose', 'ruby', 'brick', 'fire', 'heart', 'ketchup', 'ladybird', 'ladybug', 'lipstick', 'lobster', 'raspberry', 'radish', 'chilli', 'chili', 'pepper', 'postbox', 'bus', 'cardinal', 'robin', 'flag', 'wine', 'lava', 'mars', 'santa', 'elmo', 'beetroot', 'watermelon', 'stop sign', 'fire engine', 'crab', 'poppy', 'cranberry', 'flamingo', 'blush', 'rust'],
    yellow: ['banana', 'lemon', 'corn', 'sun', 'pencil', 'gold', 'pineapple', 'mango', 'butter', 'cheese', 'custard', 'mustard', 'egg yolk', 'yolk', 'daffodil', 'sunflower', 'dandelion', 'canary', 'duck', 'duckling', 'chick', 'bee', 'taxi', 'cab', 'minion', 'pikachu', 'simpsons', 'bart', 'homer', 'honey', 'sand', 'straw', 'buttercup', 'lemonade', 'highlighter', 'smiley', 'emoji', 'tennis ball', 'sponge', 'spongebob', 'school bus', 'giraffe', 'hay', 'saffron', 'turmeric'],
    green: ['lettuce', 'spinach', 'cucumber', 'broccoli', 'avocado', 'lime', 'grass', 'frog', 'turtle', 'cactus', 'emerald', 'alligator', 'crocodile', 'peas', 'pea', 'kiwi', 'apple', 'grape', 'leaf', 'tree', 'moss', 'fern', 'ivy', 'shrek', 'grinch', 'hulk', 'kermit', 'yoda', 'parrot', 'lizard', 'snake', 'cabbage', 'celery', 'kale', 'olive', 'pickle', 'mint', 'jade', 'shamrock', 'clover', 'money', 'dollar', 'algae', 'seaweed', 'pistachio', 'lime', 'traffic light'],
    soft: ['pillow', 'couch', 'sofa', 'bed', 'blanket', 'wool', 'cotton', 'silk', 'feather', 'cloud', 'teddy', 'teddy bear', 'kitten', 'puppy', 'bunny', 'rabbit', 'fur', 'velvet', 'fleece', 'cushion', 'duvet', 'mattress', 'marshmallow', 'sponge', 'bread', 'butter', 'jelly', 'foam', 'scarf', 'jumper', 'sweater', 'hoodie', 'slipper', 'slippers', 'towel', 'tissue', 'snow', 'moss', 'baby', 'cheek', 'hair', 'dough', 'clay', 'plush', 'beanbag', 'cashmere'],
    sticky: ['honey', 'syrup', 'glue', 'gum', 'tape', 'mud', 'wax', 'tar', 'sap', 'candy', 'jam', 'jelly', 'toffee', 'caramel', 'treacle', 'molasses', 'peanut butter', 'nutella', 'slime', 'sellotape', 'velcro', 'stickers', 'sticker', 'plaster', 'resin', 'paste', 'icing', 'marshmallow', 'lollipop', 'chewing gum', 'cotton candy', 'candyfloss', 'spider web', 'web', 'cobweb', 'snail', 'slug', 'sweat', 'blu tack', 'post-it'],
    smelly: ['garbage', 'trash', 'rubbish', 'skunk', 'onion', 'garlic', 'poop', 'sweat', 'sock', 'socks', 'cheese', 'fish', 'breath', 'bin', 'toilet', 'feet', 'drain', 'sewer', 'compost', 'manure', 'dung', 'durian', 'egg', 'eggs', 'farts', 'fart', 'gym bag', 'armpit', 'dog', 'wet dog', 'diaper', 'nappy', 'litter', 'kimchi', 'sprouts', 'cabbage', 'perfume', 'smoke', 'petrol', 'mould', 'mold', 'swamp', 'landfill'],
    tech: ['computer', 'laptop', 'phone', 'printer', 'keyboard', 'internet', 'wifi', 'email', 'drone', 'camera', 'calculator', 'tablet', 'ipad', 'iphone', 'smartphone', 'mouse', 'monitor', 'screen', 'tv', 'television', 'console', 'xbox', 'playstation', 'switch', 'robot', 'router', 'modem', 'charger', 'headphones', 'earbuds', 'airpods', 'speaker', 'smartwatch', 'watch', 'kindle', 'server', 'chip', 'processor', 'app', 'software', 'website', 'bluetooth', 'usb', 'webcam', 'microphone', 'alexa', 'satnav', 'gps', 'scanner', 'hard drive', 'radio', 'remote'],
    cold: ['ice', 'snow', 'winter', 'glacier', 'igloo', 'penguin', 'fridge', 'freezer', 'beer', 'wind', 'frost', 'chill', 'iceberg', 'icicle', 'hail', 'sleet', 'blizzard', 'snowman', 'snowflake', 'ice cream', 'lolly', 'popsicle', 'smoothie', 'slushie', 'milkshake', 'antarctica', 'arctic', 'north pole', 'polar bear', 'yeti', 'ice cube', 'ice pack', 'water', 'lemonade', 'soda', 'gazpacho', 'sorbet', 'gelato', 'frozen', 'elsa', 'night', 'moon', 'space', 'shower', 'stone', 'metal', 'marble'],
    hot: ['sun', 'fire', 'lava', 'oven', 'coffee', 'tea', 'soup', 'chili', 'chilli', 'steam', 'summer', 'desert', 'stove', 'pepper', 'candle', 'volcano', 'sauna', 'jacuzzi', 'bath', 'shower', 'kettle', 'toaster', 'iron', 'radiator', 'heater', 'fireplace', 'bonfire', 'grill', 'barbecue', 'bbq', 'curry', 'pizza', 'hot dog', 'hot chocolate', 'cocoa', 'sahara', 'equator', 'magma', 'flame', 'match', 'lighter', 'sunburn', 'fever', 'jalapeno', 'wasabi', 'mustard', 'tarmac', 'sand', 'engine', 'furnace', 'microwave', 'hair dryer', 'hairdryer'],
    wheels: ['car', 'truck', 'bus', 'bike', 'bicycle', 'train', 'tractor', 'plane', 'wagon', 'scooter', 'jeep', 'taxi', 'van', 'lorry', 'motorbike', 'motorcycle', 'skateboard', 'rollerblades', 'roller skates', 'wheelchair', 'pram', 'stroller', 'buggy', 'trolley', 'cart', 'shopping trolley', 'wheelbarrow', 'tram', 'unicycle', 'tricycle', 'caravan', 'trailer', 'ambulance', 'fire engine', 'limo', 'limousine', 'go kart', 'kart', 'tank', 'suitcase', 'office chair', 'segway', 'rickshaw', 'chariot', 'carriage', 'coach'],
    sweet: ['apple', 'strawberry', 'honey', 'syrup', 'caramel', 'marshmallow', 'sugar', 'candy', 'cake', 'cookie', 'donut', 'doughnut', 'chocolate', 'sweets', 'biscuit', 'brownie', 'cupcake', 'muffin', 'pie', 'tart', 'ice cream', 'jam', 'jelly', 'custard', 'pudding', 'toffee', 'fudge', 'lollipop', 'candyfloss', 'cotton candy', 'mango', 'banana', 'grape', 'peach', 'pineapple', 'watermelon', 'cherry', 'lemonade', 'cola', 'soda', 'milkshake', 'smoothie', 'nutella', 'icing', 'meringue', 'pancake', 'waffle', 'cereal'],
    heavy: ['anchor', 'car', 'elephant', 'rock', 'boulder', 'truck', 'bus', 'anvil', 'safe', 'ship', 'building', 'train', 'piano', 'whale', 'hippo', 'rhino', 'tank', 'lorry', 'plane', 'brick', 'bricks', 'concrete', 'iron', 'steel', 'lead', 'gold', 'dumbbell', 'barbell', 'kettlebell', 'weights', 'bowling ball', 'cannon', 'cannonball', 'fridge', 'washing machine', 'sofa', 'wardrobe', 'bookcase', 'suitcase', 'backpack', 'statue', 'bell', 'crane', 'mountain', 'planet', 'moon', 'sumo', 'sumo wrestler', 'bear', 'cow', 'horse'],
    loud: ['siren', 'thunder', 'drum', 'drums', 'alarm', 'scream', 'horn', 'whistle', 'explosion', 'jet', 'shout', 'yell', 'baby', 'bell', 'fireworks', 'firework', 'gun', 'cannon', 'trumpet', 'concert', 'speaker', 'guitar', 'band', 'crowd', 'stadium', 'lion', 'roar', 'dog', 'bark', 'rooster', 'motorbike', 'motorcycle', 'chainsaw', 'drill', 'hoover', 'vacuum', 'lawnmower', 'blender', 'train', 'plane', 'helicopter', 'rocket', 'volcano', 'party', 'club', 'nightclub', 'megaphone', 'airhorn', 'karaoke', 'toddler', 'teacher', 'referee', 'ambulance', 'police car'],
    sharp: ['knife', 'sword', 'needle', 'scissors', 'razor', 'glass', 'nail', 'thorn', 'claw', 'teeth', 'tooth', 'fork', 'saw', 'pin', 'axe', 'dagger', 'spear', 'arrow', 'blade', 'cactus', 'rose', 'shark', 'fang', 'fangs', 'tack', 'drawing pin', 'thumbtack', 'pencil', 'compass', 'scalpel', 'machete', 'sickle', 'scythe', 'hook', 'barb', 'barbed wire', 'spike', 'icicle', 'pick', 'chisel', 'skewer', 'shears', 'blender', 'grater', 'paper', 'beak', 'horn', 'porcupine', 'hedgehog', 'stinger'],
    expensive: ['gold', 'diamond', 'yacht', 'jet', 'car', 'house', 'ring', 'mansion', 'watch', 'rolex', 'ruby', 'emerald', 'pearl', 'ferrari', 'lamborghini', 'rolls royce', 'bentley', 'porsche', 'caviar', 'champagne', 'truffle', 'saffron', 'lobster', 'oysters', 'wagyu', 'iphone', 'macbook', 'laptop', 'tv', 'designer', 'gucci', 'prada', 'chanel', 'handbag', 'jewellery', 'jewelry', 'necklace', 'tiara', 'crown', 'castle', 'island', 'painting', 'art', 'wedding', 'university', 'tuition', 'rent', 'mortgage', 'holiday', 'cruise', 'helicopter', 'private jet', 'platinum', 'sapphire'],
    fridge: ['milk', 'butter', 'cheese', 'eggs', 'egg', 'yogurt', 'yoghurt', 'meat', 'water', 'soda', 'juice', 'fruit', 'beer', 'wine', 'salsa', 'ketchup', 'mayo', 'mustard', 'ham', 'bacon', 'sausages', 'chicken', 'fish', 'salad', 'lettuce', 'cucumber', 'tomato', 'tomatoes', 'carrots', 'celery', 'leftovers', 'cream', 'custard', 'jelly', 'jam', 'pickles', 'olives', 'hummus', 'dip', 'pesto', 'lemonade', 'cola', 'coke', 'grapes', 'berries', 'strawberries', 'cake', 'dessert', 'pudding', 'ice', 'margarine', 'tofu', 'oat milk'],
    liquid: ['water', 'milk', 'juice', 'soda', 'beer', 'wine', 'oil', 'blood', 'rain', 'soup', 'ink', 'paint', 'coffee', 'tea', 'sauce', 'honey', 'syrup', 'vinegar', 'petrol', 'gasoline', 'fuel', 'shampoo', 'soap', 'bleach', 'lava', 'mercury', 'sweat', 'tears', 'saliva', 'spit', 'smoothie', 'milkshake', 'lemonade', 'cola', 'vodka', 'whisky', 'whiskey', 'gin', 'rum', 'perfume', 'mouthwash', 'nail polish', 'glue', 'gravy', 'broth', 'cream', 'yogurt', 'river', 'sea', 'ocean', 'lake', 'puddle', 'dew'],
    late_excuse: ['traffic', 'accident', 'alarm', 'weather', 'sick', 'meeting', 'delay', 'snow', 'storm', 'rain', 'doctor', 'overslept', 'train', 'bus', 'strike', 'roadworks', 'flat tyre', 'flat tire', 'puncture', 'breakdown', 'dentist', 'dog', 'cat', 'kids', 'baby', 'childcare', 'school run', 'flood', 'fog', 'ice', 'hangover', 'headache', 'migraine', 'parking', 'petrol', 'keys', 'phone', 'wallet', 'lost', 'directions', 'satnav', 'detour', 'diversion', 'queue', 'appointment', 'emergency', 'plumber', 'boiler', 'delivery', 'jet lag', 'insomnia', 'wardrobe', 'outfit'],
    gym: ['treadmill', 'dumbbell', 'barbell', 'kettlebell', 'weights', 'bench', 'mat', 'yoga mat', 'towel', 'locker', 'shower', 'mirror', 'trainer', 'trainers', 'leggings', 'shorts', 'water', 'bottle', 'protein', 'shake', 'bike', 'rower', 'rope', 'skipping rope', 'ball', 'gloves', 'sweat', 'headphones', 'music', 'sauna', 'pool', 'squats', 'plank', 'pushups', 'situps', 'lunges', 'burpees', 'reps', 'sets', 'cardio', 'yoga', 'pilates', 'spin', 'zumba', 'coach', 'instructor', 'membership', 'muscles', 'abs', 'biceps'],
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
