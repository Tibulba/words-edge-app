import { supabase, hasCloud } from '../lib/supabase';

/*
 * A room is a Supabase Realtime channel named after the room code. No table,
 * no server: presence says who is in, broadcast carries the messages. The host
 * is the referee - it runs the engine and sends state views; the joiner sends
 * inputs (its shields, an answer, a shot). Without the cloud switched on
 * (hasCloud false) openRoom returns null and the duel offers the computer only.
 *
 * A room that is asked for is not yet a room: `onStatus(true)` says the channel
 * is up, `onStatus(false)` that it could not be reached (or dropped). Nothing
 * is said once the room has been closed from this side.
 */
export function openRoom(code, { me, onMessage, onPresence, onStatus }) {
    if (!hasCloud) return null;
    const channel = supabase.channel(`duel:${code}`, { config: { broadcast: { self: false }, presence: { key: me.id } } });
    channel.on('broadcast', { event: 'duel' }, ({ payload }) => onMessage?.(payload));
    channel.on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        onPresence?.(Object.keys(state));
    });
    let closed = false;
    channel.subscribe(async (status) => {
        if (closed) return;
        if (status !== 'SUBSCRIBED') { onStatus?.(false); return; }   // CHANNEL_ERROR, TIMED_OUT, CLOSED
        onStatus?.(true);
        await channel.track({ name: me.name, at: Date.now() });
    });
    return {
        send: (payload) => channel.send({ type: 'broadcast', event: 'duel', payload }),
        close: () => { closed = true; supabase.removeChannel(channel); },
    };
}
