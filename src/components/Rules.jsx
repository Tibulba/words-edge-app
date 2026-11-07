import { rulesInOrder } from '../game/engine';

/*
 * The rules on a card, as the run, the duel and the lab all show them: the
 * letter rule in the accent, the extra rules beside it, in the order of the
 * word (rulesInOrder: starts-with on the left, ends-with on the right).
 *
 * Four rules (the fourth comes late, at 125x) are too many for a phone's width
 * in a row: there they sit two by two, still starting-left and ending-right;
 * wider screens keep the row, a size down. `tight` is the tower's keyboard-up
 * layout, which closes the row up.
 */
export function Rule({ label, value, accent = false, tight = false, small = false }) {
    return (
        <div className={`flex-1 text-center ${small ? 'px-1' : 'px-3'} ${tight ? 'py-1' : small ? 'py-2' : 'py-3'}`}>
            <div className={`font-data uppercase text-textSecondary ${small ? 'text-[10px] tracking-[0.12em]' : 'text-[11px] tracking-[0.18em]'}`}>{label}</div>
            <div className={`mt-1 font-heading font-bold ${small ? 'text-lg' : 'text-xl'} ${accent ? 'text-accent' : 'text-textPrimary'}`}>
                {value}
            </div>
        </div>
    );
}

export function Rules({ card, tight = false, className = '' }) {
    const rules = rulesInOrder(card);
    const four = rules.length >= 4;
    return (
        <div className={`${four ? 'grid grid-cols-2 gap-2 sm:flex' : 'flex gap-2'} ${className}`}>
            {rules.map((r) => <Rule key={`${r.label}-${r.value}`} label={r.label} value={r.value} accent={r.accent} tight={tight} small={four} />)}
        </div>
    );
}
