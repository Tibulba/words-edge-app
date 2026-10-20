import { supabase, hasCloud } from '../lib/supabase';

/*
 * A room is a Supabase Realtime channel named after the room code. No table,
 * no server: presence says who is in, broadcast carries the messages. The host
 * is the referee - it runs the engine and sends state views; the joiner sends
 * inputs (its shields, an answer, a shot). Without the cloud switched on
 * (hasCloud false) openRoom returns null and the duel offers the computer only.
 */
export function openRoom(code, { me, onMessage, onPresence }) {
    if (!hasCloud) return null;
    const channel = supabase.channel(`duel:${code}`, { config: { broadcast: { self: false }, presence: { key: me.id } } });
    channel.on('broadcast', { event: 'duel' }, ({ payload }) => onMessage?.(payload));
    channel.on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        onPresence?.(Object.keys(state));
    });
    channel.subscribe(async (status) => {
        if (status === 'SUBSCRIBED') await channel.track({ name: me.name, at: Date.now() });
    });
    return {
        send: (payload) => channel.send({ type: 'broadcast', event: 'duel', payload }),
        close: () => supabase.removeChannel(channel),
    };
}
