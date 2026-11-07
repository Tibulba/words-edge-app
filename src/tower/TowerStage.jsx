import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { createTowerScene, CELL, OMEN } from './towerScene';
import { towerSound, setStrain } from './towerSfx';
import { play } from '../lib/sfx';

/*
 * The tower, behind a run: the scene (towerScene.js) on a canvas that fills
 * the screen under the page, the veil that keeps the card's words readable
 * over it, and the tower's sounds. WordsEdge mounts it when the tower flag is
 * on (lib/flags.js) and tells it what the run is doing through the ref.
 *
 * `stageTop` is where the card ends, in px from the top of the screen: the
 * gantry, the hoist, the eye and the builder are kept below that line, and
 * the veil covers what is above it. `lifted` takes the veil away (the run is
 * lost: the ending is seen on the whole screen). `dim` darkens everything
 * (the game-over screen is up, and the tower is only a presence behind it).
 *
 * It sits at a negative z-index inside the page body, which is a stacking
 * context of its own: over the page's black, under everything on the page.
 */
const VEIL = 0.84;

const TowerStage = forwardRef(function TowerStage({ look = 'mason', stageTop = 0, lifted = false, dim = false }, ref) {
    const box = useRef(null), canvas = useRef(null), scene = useRef(null);
    const run = useRef({ fool: false, onLanded: null, lastBrick: 0, lastTick: 0, bleedFor: 0, bleedAt: 0 });

    useEffect(() => {
        const s = createTowerScene(canvas.current, {
            onZap: () => towerSound('zap'),
            onFall: (dur, floating) => {
                if (floating) { towerSound('chute'); towerSound('whistle', { dur }); } else { towerSound('fall', { dur }); towerSound('rip', { dur }); }
            },
            onOver: () => { const r = run.current; if (r.fool) play('laugh'); r.onLanded?.(); },
            onGround: () => towerSound('splat'),
            onRelic: (name, opts) => towerSound(name, opts),
        });
        scene.current = s;
        const ro = new ResizeObserver(() => s.resize());
        ro.observe(box.current);
        return () => { ro.disconnect(); setStrain(0, { fast: true }); s.destroy(); scene.current = null; };
    }, []);
    useEffect(() => { scene.current?.setStageTop(Math.round(stageTop / CELL)); }, [stageTop]);
    useEffect(() => { scene.current?.setBuilder(look); }, [look]);

    useImperativeHandle(ref, () => ({
        // A run opens: the footing goes down on 3, 2, 1 (onCount), and onGo is the moment to deal the first card.
        begin({ fool = false, onCount = null, onGo = null } = {}) {
            const s = scene.current;
            if (!s) { onGo?.(); return; }
            Object.assign(run.current, { fool, onLanded: null, bleedFor: 0, bleedAt: 0 });
            setStrain(0, { fast: true });
            s.setPaused(false); s.setFool(fool); s.reset();
            s.intro({ onBeat: (n) => { if (n > 0) { towerSound('stone', { delay: 0.17, step: 3 - n }); onCount?.(n); } else onGo?.(); } });
        },
        // A card is dealt (`unlocked`: it carries a new rule - the tower climbs through cloud).
        deal(multiplier, unlocked = false) {
            scene.current?.deal(multiplier);
            Object.assign(run.current, { bleedFor: 0, bleedAt: 0 });
            setStrain(0, { fast: true });
            if (unlocked) towerSound('wind', { delay: 0.3 });
        },
        // What is left of the card, 1 to 0, each time it drains: the block thins, the winch ticks faster, the strain comes up.
        value(fraction) {
            const s = scene.current, r = run.current, now = performance.now();
            if (!s) return;
            s.setValue(fraction);
            setStrain(Math.max(0, (0.62 - fraction) / 0.62) * 0.6 * (r.fool ? 0.45 : 1));
            if (now - r.lastTick > 150 + 800 * fraction) { r.lastTick = now; towerSound('ratchet', { f: fraction }); }
        },
        // The card is spent and the score itself is going: one brick off the top, and the strain howls the longer it lasts.
        bleed() {
            const r = run.current, now = performance.now();
            scene.current?.bleedTick();
            r.bleedFor += r.bleedAt ? Math.min(1500, now - r.bleedAt) : 0; r.bleedAt = now;
            setStrain(Math.min(1, 0.7 + r.bleedFor / 9000) * (r.fool ? 0.45 : 1));
            if (now - r.lastBrick > 120) { r.lastBrick = now; towerSound('brick'); }
        },
        typing(text) { scene.current?.setTyping(text); },
        // A word laid: { word, fraction, tier, crooked, gain }
        land(o) { scene.current?.land(o); towerSound('land', { delay: 0.13 }); setStrain(0, { fast: true }); },
        skip() { scene.current?.skip(); towerSound('bite'); },
        hint(fraction) { scene.current?.hint(fraction); towerSound('chip'); },
        pause(on) { scene.current?.setPaused(on); if (on) setStrain(0, { fast: true }); },
        // The run is lost: the omen and the bolt (or, for the Fool, the slip and the parachute). onLanded: the builder is on the ground.
        lose({ fool = false, onLanded = null } = {}) {
            const s = scene.current;
            if (!s) { onLanded?.(); return; }
            Object.assign(run.current, { fool, onLanded });
            setStrain(0, { fast: true });
            if (fool) { s.slip(); towerSound('slip'); } else { s.strike(); towerSound('omen', { dur: OMEN }); towerSound('thunder', { delay: OMEN }); }
        },
        skipEnding() { scene.current?.skipEnding(); },
        // The run ended some other way (walked away from): let go of the tension, leave the tower as it stands.
        rest() { setStrain(0, { fast: true }); scene.current?.setPaused(false); },
    }), []);

    return (
        <>
            <div ref={box} aria-hidden="true" className="fixed inset-0 z-[-1] overflow-hidden">
                <canvas ref={canvas} className="absolute left-0 top-0" style={{ imageRendering: 'pixelated' }} />
            </div>
            <div
                aria-hidden="true"
                className="pointer-events-none fixed inset-x-0 top-0 z-[-1] transition-opacity duration-700"
                style={{ height: stageTop + 44, opacity: lifted ? 0 : 1, background: `linear-gradient(to bottom, rgba(0,0,0,${VEIL}) 0, rgba(0,0,0,${VEIL}) calc(100% - 76px), rgba(0,0,0,0) 100%)` }}
            />
            <div aria-hidden="true" className={`pointer-events-none fixed inset-0 z-[-1] bg-black transition-opacity duration-700 ${dim ? 'opacity-[0.86]' : 'opacity-0'}`} />
        </>
    );
});

export default TowerStage;
