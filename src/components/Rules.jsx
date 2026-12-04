import { rulesInOrder } from '../game/engine';

/*
 * The rules on a card, as the run, the duel and the lab all show them: the
 * letter rule in the accent, the extra rules beside it, in the order of the
 * word (rulesInOrder: starts-with on the left, ends-with on the right).
 *
 * Four rules (the fourth comes late, at 125x) are too many for a phone's width
 * in a row: there they sit two by two, still starting-left and ending-right;
 * wider screens keep the row, a size down.
 *
 * `tight` is the tower's keyboard-up layout, where every row the card takes is
 * a row the tower loses: there a rule is one line, its label beside its value,
 * and the rules run on together, centred, wrapping only when they must (a long
 * value such as ENDS IN A CONSONANT, or three and four of them).
 */
export function Rule({ label, value, accent = false, tight = false, small = false }) {
    if (tight) {
        return (
            <div className="inline-flex items-baseline gap-2 whitespace-nowrap">
                <span className="font-data text-[10px] uppercase tracking-[0.15em] text-textSecondary">{label}</span>
                <span className={`font-heading text-xl leading-none ${accent ? 'text-accent' : 'text-textPrimary'}`}>{value}</span>
            </div>
        );
    }
    return (
        <div className={`flex-1 text-center ${small ? 'px-1' : 'px-3'} ${tight ? 'py-1' : small ? 'py-2' : 'py-3'}`}>
            <div className={`font-data uppercase text-textSecondary ${small ? 'text-[10px] tracking-[0.12em]' : 'text-[11px] tracking-[0.18em]'}`}>{label}</div>
            <div className={`mt-1 font-heading font-bold ${small ? 'text-lg' : 'text-xl'} ${accent ? 'text-accent' : 'text-textPrimary'}`}>
                {value}
            </div>
        </div>
    );
}

// `extraOnly` leaves the letter rule out: a rhyme card shows its word as the heading, so only its extra rules sit here.
export function Rules({ card, tight = false, className = '', extraOnly = false }) {
    const rules = rulesInOrder(card).filter((r) => !(extraOnly && r.accent));
    if (!rules.length) return null;
    const four = rules.length >= 4;
    if (tight) {
        return (
            <div className={`flex flex-wrap items-baseline justify-center gap-x-5 gap-y-1.5 py-1 ${className}`}>
                {rules.map((r) => <Rule key={`${r.label}-${r.value}`} label={r.label} value={r.value} accent={r.accent} tight />)}
            </div>
        );
    }
    return (
        <div className={`${four ? 'grid grid-cols-2 gap-2 sm:flex' : 'flex gap-2'} ${className}`}>
            {rules.map((r) => <Rule key={`${r.label}-${r.value}`} label={r.label} value={r.value} accent={r.accent} tight={tight} small={four} />)}
        </div>
    );
}
