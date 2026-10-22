/*
 * British and American spellings are the same word. The library has no
 * region, so a player who types "colour" or "color", "doughnut" or "donut",
 * "organise" or "organize" must land on the same entry. `variants(word)`
 * gives the other spellings a word might have, both directions; whoever
 * looks a word up tries the word first and then each variant. Nothing here
 * decides whether a spelling is real: the lexicon and the index do that.
 *
 * Two sources: a table of pairs no rule covers (grey/gray, tyre/tire,
 * aubergine/eggplant - the vocabulary as well as the spelling), and suffix
 * rules for the regular families (-our/-or, -ise/-ize, -re/-er, -ll-/-l-,
 * -ogue/-og, -ence/-ense, ae/oe/e).
 */
const PAIRS = [
    ['grey', 'gray'], ['tyre', 'tire'], ['kerb', 'curb'], ['aluminium', 'aluminum'], ['mum', 'mom'], ['mummy', 'mommy'],
    ['pyjamas', 'pajamas'], ['pyjama', 'pajama'], ['doughnut', 'donut'], ['cosy', 'cozy'], ['jewellery', 'jewelry'],
    ['programme', 'program'], ['cheque', 'check'], ['draught', 'draft'], ['plough', 'plow'], ['mould', 'mold'], ['moult', 'molt'],
    ['moustache', 'mustache'], ['whisky', 'whiskey'], ['sulphur', 'sulfur'], ['sulphate', 'sulfate'], ['aeroplane', 'airplane'],
    ['storey', 'story'], ['maths', 'math'], ['sceptic', 'skeptic'], ['sceptical', 'skeptical'], ['artefact', 'artifact'],
    ['axe', 'ax'], ['judgement', 'judgment'], ['enquiry', 'inquiry'], ['gaol', 'jail'], ['tonne', 'ton'], ['yoghurt', 'yogurt'],
    ['practise', 'practice'], ['smoulder', 'smolder'], ['carburettor', 'carburetor'], ['chilli', 'chili'], ['omelette', 'omelet'],
    ['liquorice', 'licorice'], ['titbit', 'tidbit'], ['woollen', 'woolen'], ['tsar', 'czar'], ['cypher', 'cipher'],
    ['furore', 'furor'], ['mediaeval', 'medieval'], ['speciality', 'specialty'], ['nought', 'naught'], ['fillet', 'filet'],
    ['annexe', 'annex'], ['glycerine', 'glycerin'], ['aubergine', 'eggplant'], ['courgette', 'zucchini'], ['coriander', 'cilantro'],
    ['rocket', 'arugula'], ['crisps', 'potato chips'], ['chips', 'fries'], ['chips', 'french fries'], ['biscuit', 'cookie'],
    ['sweets', 'candy'], ['candyfloss', 'cotton candy'], ['candy floss', 'cotton candy'], ['icing sugar', 'powdered sugar'],
    ['caster sugar', 'superfine sugar'], ['cornflour', 'cornstarch'], ['porridge', 'oatmeal'], ['prawn', 'shrimp'],
    ['mince', 'ground beef'], ['spring onion', 'scallion'], ['swede', 'rutabaga'], ['beetroot', 'beet'], ['mangetout', 'snow pea'],
    ['broad bean', 'fava bean'], ['fizzy drink', 'soda'], ['takeaway', 'takeout'], ['starter', 'appetizer'], ['pudding', 'dessert'],
    ['ice lolly', 'popsicle'], ['lolly', 'lollipop'], ['toffee apple', 'candy apple'], ['fairy cake', 'cupcake'], ['jacket potato', 'baked potato'],
    ['nappy', 'diaper'], ['dummy', 'pacifier'], ['pram', 'stroller'], ['pushchair', 'stroller'], ['cot', 'crib'], ['flat', 'apartment'],
    ['lift', 'elevator'], ['tap', 'faucet'], ['torch', 'flashlight'], ['bin', 'trash can'], ['rubbish', 'trash'], ['rubbish', 'garbage'],
    ['dustbin', 'garbage can'], ['hoover', 'vacuum'], ['cooker', 'stove'], ['hob', 'stovetop'], ['worktop', 'countertop'],
    ['wardrobe', 'closet'], ['cupboard', 'cabinet'], ['curtains', 'drapes'], ['duvet', 'comforter'], ['loo', 'toilet'],
    ['garden', 'yard'], ['car park', 'parking lot'], ['motorway', 'freeway'], ['motorway', 'highway'], ['pavement', 'sidewalk'],
    ['zebra crossing', 'crosswalk'], ['roundabout', 'traffic circle'], ['lorry', 'truck'], ['bonnet', 'hood'], ['boot', 'trunk'],
    ['windscreen', 'windshield'], ['petrol', 'gas'], ['petrol', 'gasoline'], ['number plate', 'license plate'], ['indicator', 'turn signal'],
    ['gearbox', 'transmission'], ['estate car', 'station wagon'], ['saloon', 'sedan'], ['people carrier', 'minivan'],
    ['trainers', 'sneakers'], ['jumper', 'sweater'], ['trousers', 'pants'], ['waistcoat', 'vest'], ['vest', 'tank top'],
    ['dressing gown', 'robe'], ['braces', 'suspenders'], ['wellies', 'rain boots'], ['anorak', 'parka'], ['bum bag', 'fanny pack'],
    ['handbag', 'purse'], ['purse', 'wallet'], ['nail varnish', 'nail polish'], ['plaster', 'band-aid'], ['chemist', 'drugstore'],
    ['pharmacy', 'drugstore'], ['queue', 'line'], ['holiday', 'vacation'], ['autumn', 'fall'], ['film', 'movie'], ['cinema', 'movie theater'],
    ['football', 'soccer'], ['athletics', 'track and field'], ['draughts', 'checkers'], ['noughts and crosses', 'tic-tac-toe'],
    ['full stop', 'period'], ['rubber', 'eraser'], ['mobile', 'cell phone'], ['mobile phone', 'cell phone'], ['post', 'mail'],
    ['postcode', 'zip code'], ['postman', 'mailman'], ['primary school', 'elementary school'], ['secondary school', 'high school'],
    ['head teacher', 'principal'], ['timetable', 'schedule'], ['cv', 'resume'], ['solicitor', 'lawyer'], ['barrister', 'attorney'],
    ['estate agent', 'realtor'], ['shop', 'store'], ['shopping trolley', 'shopping cart'], ['off licence', 'liquor store'], ['pub', 'bar'],
    ['aerial', 'antenna'], ['telly', 'tv'], ['ladybird', 'ladybug'], ['cockerel', 'rooster'], ['cling film', 'plastic wrap'],
    ['kitchen roll', 'paper towel'], ['washing up liquid', 'dish soap'], ['tea towel', 'dish towel'], ['flannel', 'washcloth'],
    ['zip', 'zipper'], ['tights', 'pantyhose'], ['knickers', 'panties'], ['pants', 'underwear'], ['bap', 'bun'], ['scone', 'biscuit'],
    ['treacle', 'molasses'], ['golden syrup', 'corn syrup'], ['bangers', 'sausages'], ['chippy', 'fish and chip shop'],
];

// suffix rules: [british, american]; a word ending in one becomes the other
const SUFFIX = [
    ['our', 'or'], ['ours', 'ors'], ['oured', 'ored'], ['ouring', 'oring'], ['ourite', 'orite'], ['ourites', 'orites'], ['ourful', 'orful'],
    ['ourable', 'orable'], ['ourist', 'orist'], ['ourism', 'orism'],
    ['ise', 'ize'], ['ises', 'izes'], ['ised', 'ized'], ['ising', 'izing'], ['iser', 'izer'], ['isers', 'izers'], ['isation', 'ization'],
    ['isations', 'izations'], ['yse', 'yze'], ['ysed', 'yzed'], ['ysing', 'yzing'], ['yses', 'yzes'],
    ['tre', 'ter'], ['tres', 'ters'], ['bre', 'ber'], ['bres', 'bers'],
    ['lled', 'led'], ['lling', 'ling'], ['ller', 'ler'], ['llers', 'lers'], ['llor', 'lor'], ['llors', 'lors'],
    ['ogue', 'og'], ['ogues', 'ogs'],
    ['ence', 'ense'], ['ences', 'enses'],
    ['gramme', 'gram'], ['grammes', 'grams'],
];
// where the american form is the longer one (enrol/enroll, fulfil/fulfill, skilful/skillful)
const SUFFIX_REVERSED = [['ol', 'oll'], ['il', 'ill'], ['ilful', 'illful'], ['ilment', 'illment'], ['olment', 'ollment']];

const pairMap = new Map();
for (const [a, b] of PAIRS) {
    if (!pairMap.has(a)) pairMap.set(a, new Set());
    if (!pairMap.has(b)) pairMap.set(b, new Set());
    pairMap.get(a).add(b); pairMap.get(b).add(a);
}

function suffixVariants(w) {
    const out = [];
    for (const [a, b] of [...SUFFIX, ...SUFFIX_REVERSED]) {
        if (w.length > a.length + 2 && w.endsWith(a)) out.push(w.slice(0, -a.length) + b);
        if (w.length > b.length + 2 && w.endsWith(b)) out.push(w.slice(0, -b.length) + a);
    }
    // ae / oe inside a word (paediatric, manoeuvre, encyclopaedia, foetus)
    if (/ae|oe/.test(w)) out.push(w.replace(/ae/g, 'e').replace(/oe/g, 'e'));
    return out;
}

/* The other spellings a word might have. Lowercase in, lowercase out; the word itself is never included. */
export function variants(raw) {
    const w = raw.toLowerCase().trim();
    if (!w) return [];
    const out = new Set();
    for (const v of pairMap.get(w) || []) out.add(v);
    for (const v of suffixVariants(w)) out.add(v);
    // a phrase: each word in it may vary ("colour wheel" -> "color wheel")
    if (w.includes(' ')) {
        const parts = w.split(' ');
        parts.forEach((p, i) => {
            for (const v of [...(pairMap.get(p) || []), ...suffixVariants(p)]) {
                const copy = [...parts]; copy[i] = v; out.add(copy.join(' '));
            }
        });
    }
    out.delete(w);
    return [...out];
}

/* All of PAIRS, for building the lexicon: every spelling in the table is a real word. */
export const SPELLING_PAIRS = PAIRS;
