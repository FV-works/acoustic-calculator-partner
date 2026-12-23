/* The stage: the visitor's own room as a drawing, the time scale and what it means.
 * The geometry comes from room-scene.js, the sentences from wording.js. */
const { useState, useEffect, useRef, useMemo } = React;
const A = window.Acoustics, U = window.Units, BRAND = window.CONFIG.brand, secs = A.secs;

/* A number that glides to its new value, so the echo lines shrink when a fixture is added */
function useGlide(value, ms = 600) {
  const [now, setNow] = useState(value), current = useRef(value);
  useEffect(() => {
    const from = current.current, set = v => { current.current = v; setNow(v); };
    if (from === value) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { set(value); return undefined; }
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(t) {
      const p = Math.min(1, Math.max(0, t - start) / ms);
      set(p < 1 ? from + (value - from) * (1 - (1 - p) ** 3) : value);
      if (p < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return now;
}

function useWidth(start) {
  const ref = useRef(null), [width, setWidth] = useState(start);
  useEffect(() => {
    const watch = new ResizeObserver(([e]) => setWidth(Math.max(120, Math.floor(e.contentRect.width))));
    watch.observe(ref.current);
    return () => watch.disconnect();
  }, []);
  return [ref, width];
}

const path = d => d.map(([c, ...p]) => c + p.map(v => +v.toFixed(3)).join(' ')).join('');

/* dims = show length and height as dimension lines */
function RoomDrawing({ room, type, fixtures = [], time, calm, dims }) {
  const [ref, width] = useWidth(480), glide = useGlide(Math.min(time, 6.5));
  const speech = x => A.speech(x), real = Math.max(room.l, room.w), wallArea = 2 * room.h * (room.l + room.w);
  const scene = useMemo(() => window.RoomScene.scene({
    l: room.l, w: room.w, h: room.h, type, fixtures, time: glide, panels: room.panels.area / wallArea,
    soft: { floor: speech(room.floor), walls: speech(room.walls), ceiling: speech(room.ceiling) },
  }), [room, type, fixtures, glide]);
  const side = dims ? 58 : 6, below = dims ? 30 : 2, tall = Math.min(400, width * .5);
  const k = Math.min((width - side) / scene.L, tall / scene.H), w = scene.L * k, h = scene.H * k;
  return (
    <div className="room" ref={ref}>
      <svg width={width} height={Math.ceil(h) + below + 2} role="img"
        aria-label={`Section of the room, ${U.fmtLen(real)} by ${U.fmtLen(room.h)} ${U.len}. A voice keeps bouncing for ${secs(time)} seconds.`}>
        <g transform={`translate(1 ${h + 1}) scale(${k} ${-k})`} fill="none" strokeLinejoin="round" strokeLinecap="round">
          {window.RoomScene.layers(scene, calm).map((p, i) => (
            <path key={i} d={path(p.d)} opacity={p.opacity} strokeWidth={p.stroke && (p.m || p.px / k)}
              style={{ fill: p.fill && `var(--draw-${p.fill})`, stroke: p.stroke && `var(--draw-${p.stroke})` }} />
          ))}
        </g>
        {dims && (
          <g className="dims" aria-hidden="true">
            <path d={`M1.5 ${h + 11}v10M${w} ${h + 11}v10M1.5 ${h + 16}H${w}M${w + 11} 1.5h10M${w + 11} ${h}h10M${w + 16} 1.5V${h}`} />
            <text x={w / 2} y={h + 21} textAnchor="middle">{`${U.fmtLen(real)} ${U.len}`}</text>
            <text x={w + 24} y={h / 2 + 5}>{U.fmtLen(room.h)}</text>
          </g>
        )}
      </svg>
    </div>
  );
}

/* The ceiling is the time axis, green as far as the recommended value. The levels are marked on top of it;
 * the room hangs below it like a lamp, so the marks and the cables never cross. */
function TimeScale({ calc, on, calm }) {
  const cap = t => Math.min(t, 6), max = Math.max(cap(calc.before), calc.target) * 1.35;
  const At = ({ kind, t, children }) => <div className={kind} style={{ '--x': cap(t) / max }}><i></i><p>{children}</p></div>;
  return (
    <div className={`scale ${calm ? 'calm' : ''}`} role="group" aria-label="Reverberation time">
      {At({ kind: 'mark ideal', t: calc.ideal, children: <>Ideal <b>{secs(calc.ideal)} s</b></> })}
      {At({ kind: 'mark goal', t: calc.target, children: <>Recommended <b>{secs(calc.target)} s</b></> })}
      {on && At({ kind: 'hang before', t: calc.before, children: <>Before <b>{secs(calc.before)} s</b></> })}
      {At({ kind: 'hang now', t: calc.after, children: <><strong>{secs(calc.after)}</strong> <span>seconds {on ? `with ${BRAND}` : 'now'}</span></> })}
    </div>
  );
}

function Status({ title, text }) {
  return <div className="status"><h2>{title}</h2>{text && <p>{text}</p>}</div>;
}

Object.assign(window, { RoomDrawing, TimeScale, Status, useWidth });
