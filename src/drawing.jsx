/* The drawings on the screen, as SVG. The geometry comes from room-scene.js, drawing-parts.js and material-art.js. */
const { useState, useEffect, useRef, useMemo } = React;
const A = window.Acoustics, U = window.Units, S = window.RoomScene;
const NONE = [];

/* A number that glides to its new value, so the rings shrink when a fixture is added */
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
/* A list of paths, k pixels per metre */
const Shapes = ({ list, k }) => list.map((p, i) => (
  <path key={i} className={p.voice && 'ring'} d={path(p.d)} opacity={p.opacity} strokeWidth={p.stroke && (p.m || p.px / k)} style={{ '--i': p.voice && i, fill: p.fill && `var(--draw-${p.fill})`, stroke: p.stroke && `var(--draw-${p.stroke})` }} />
));
const Canvas = ({ width, height, k, x = 0, y = 0, children, ...rest }) => (
  <svg width={width} height={height} {...rest}><g transform={`translate(${x} ${height - y}) scale(${k} ${-k})`} fill="none" strokeLinejoin="round" strokeLinecap="round">{children}</g></svg>
);

/* The room in perspective. time = seconds of reverberation (0 = no rings) · level = how loud the echo still is (0-1) · dims = show the size · tall = most pixels high */
function RoomDrawing({ room, type, fixtures = NONE, finishes, time = 0, level = 1, calm, dims, tall = 420 }) {
  const [ref, width] = useWidth(480), glide = useGlide(Math.min(time, 6));
  const scene = useMemo(() => S.scene({ ...room, scene: window.ROOM_PRESETS[type].scene, fixtures, finishes, panels: room.panels.area / (2 * room.h * (room.l + room.w)) }), [room, type, fixtures, finishes]);
  const side = dims ? 62 : 2, below = dims ? 30 : 1, k = Math.min((width - side) / scene.W, tall / scene.H), w = scene.W * k, h = scene.H * k;
  const back = useMemo(() => <Shapes list={scene.back} k={k} />, [scene, k]), items = useMemo(() => <Shapes list={scene.items} k={k} />, [scene, k]);
  const text = m => `${U.fmtLen(m)} ${U.len}`, [cx, cy] = scene.corner, turn = -Math.atan2(cy, cx - scene.W) * 180 / Math.PI + 180;
  return (
    <div className="room" ref={ref}>
      <Canvas width={Math.ceil(w) + side} height={Math.ceil(h) + below + 1} k={k} x={1} y={below} role="img"
        aria-label={`${type}, ${U.fmtLen(room.l)} by ${U.fmtLen(room.w)} by ${U.fmtLen(room.h)} ${U.len}.${time ? ` A voice lingers for ${A.secs(time)} seconds.` : ''}`}>
        {back}<Shapes list={S.voice(scene, glide, calm, level)} k={k} />{items}<Shapes list={[S.frame(scene)]} k={k} />
        {dims && (
          <g className="dims" aria-hidden="true" transform={`scale(${1 / k} ${-1 / k})`}>
            <path d={`M.5 10v10M${w} 10v10M.5 15H${w}M${w + 11} 0h10M${w + 11} ${-h}h10M${w + 16} 0V${-h}`} />
            <text x={w / 2} y={20} textAnchor="middle">{text(scene.front)}</text>
            <text x={w + 25} y={5 - h / 2}>{text(room.h)}</text>
            <text transform={`translate(${(scene.W * .68 + cx * .32) * k} ${-cy * .32 * k}) rotate(${turn})`} y={5} textAnchor="middle">{text(scene.deep)}</text>
          </g>
        )}
      </Canvas>
    </div>
  );
}

/* What someone says in this room, with the echo behind it. longest = the longest time on the page, so all sentences have one scale */
const measure = text => { const c = document.createElement('canvas').getContext('2d'); c.font = '400 100px Outfit'; return c.measureText(text).width / 100; };
function Sentence({ text, time, longest, ideal, calm }) {
  const [ref, width] = useWidth(600), [em, setEm] = useState(() => measure(text));
  useEffect(() => { let on = true; document.fonts.ready.then(() => on && setEm(measure(text))); return () => { on = false; }; }, [text]);
  const { size, trail } = window.Wording.echo(text, em, width, time, longest, ideal);
  return (
    <div className={`sentence ${calm ? 'calm' : ''}`} ref={ref}>
      <span className="sr-only">“{text}”</span>
      <svg width={width} height={Math.ceil(size * 1.3)} style={{ fontSize: size }} aria-hidden="true">
        <text y={size}>{text}</text>
        {trail.map(([x, opacity, at]) => <text key={at} className="lingers" x={x} y={size} opacity={opacity} style={{ '--at': `${at}s` }}>{text}</text>)}
      </svg>
    </div>
  );
}

/* Small pictures on the cards: a finish as a pattern, furniture or a room type as a scene */
const TILE = 76;
const Swatch = ({ art, soft }) => {
  const metres = 1.55, k = TILE / metres;
  const list = useMemo(() => (window.DrawingParts.pictures[art] ? null : [{ d: window.materialArt(art, metres, metres).flat(), stroke: 'sage', px: 1.1 }]), [art]);
  if (art === 'unknown') return <span className="picture" aria-hidden="true"><b>?</b></span>;
  if (!list) return <Picture parts={window.DrawingParts.pictures[art]()} soft={soft} />;
  return <span className={`picture ${soft ? 'soft' : ''}`} aria-hidden="true"><Canvas width={TILE} height={TILE} k={k}><Shapes list={list} k={k} /></Canvas></span>;
};
function Picture({ parts, soft, wide = TILE, group }) {
  const list = useMemo(() => {
    const x = parts.flatMap(p => p.d.flatMap(([, ...v]) => v.filter((_, i) => i % 2 === 0).flatMap(n => [n - (p.w || 0) / 2, n + (p.w || 0) / 2])));
    return { from: Math.min(...x), to: Math.max(...x), shapes: parts.map(p => (p.look === 'people' || p.look === 'me' ? { d: p.d, [p.w ? 'stroke' : 'fill']: p.look === 'me' ? 'ink' : 'people', m: p.w } : { ...S.LOOKS[p.look], d: p.d })) };
  }, [group, soft]);
  const k = Math.min((wide - 14) / (list.to - list.from), (TILE - 16) / (group ? 1.85 : 1.6)), free = (wide - (list.to - list.from) * k) / 2;
  return <span className={`picture ${soft ? 'soft' : ''}`} style={{ '--wide': `${wide}px` }} aria-hidden="true"><Canvas width={wide} height={TILE} k={k} x={free - list.from * k} y={9}><Shapes list={list.shapes} k={k} /></Canvas></span>;
}
/* The people and furniture of a room type */
const TypePicture = ({ type }) => { const { scene } = window.ROOM_PRESETS[type]; return <Picture group={scene} wide={96} parts={window.DrawingParts.SETTINGS[scene].group(3.5, true).parts} />; };

Object.assign(window, { RoomDrawing, Sentence, Swatch, TypePicture, useWidth });
