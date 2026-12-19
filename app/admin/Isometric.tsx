import type { ReactNode } from "react";
export const project = (a: number, b: number) => [
  500 + (a - b) * 0.94,
  132 + (a + b) * 0.52,
];
export const stations = [
  [55, 166],
  [165, 66],
  [326, 66],
  [446, 165],
  [62, 322],
  [168, 446],
  [323, 448],
  [445, 333],
];
export const meeting = [
  [158, 203],
  [196, 156],
  [285, 155],
  [340, 204],
  [159, 292],
  [218, 339],
  [307, 340],
  [344, 283],
];
function At({
  a,
  b,
  z = 0,
  children,
}: {
  a: number;
  b: number;
  z?: number;
  children: ReactNode;
}) {
  const [x, y] = project(a, b);
  return <g transform={`translate(${x} ${y - z})`}>{children}</g>;
}
function Box({
  a,
  b,
  w,
  d,
  h,
  z = 0,
  top = "#fcfaf0",
  left = "#b5c9cc",
  right = "#859da2",
}: {
  a: number;
  b: number;
  w: number;
  d: number;
  h: number;
  z?: number;
  top?: string;
  left?: string;
  right?: string;
}) {
  const p = (x: number, y: number, t: number) => {
    const [u, v] = project(a + x, b + y);
    return u + "," + (v - z - t);
  };
  return (
    <g>
      <polygon
        fill={left}
        points={[p(0, d, 0), p(0, d, h), p(w, d, h), p(w, d, 0)].join(" ")}
      />
      <polygon
        fill={right}
        points={[p(w, 0, 0), p(w, 0, h), p(w, d, h), p(w, d, 0)].join(" ")}
      />
      <polygon
        fill={top}
        points={[p(0, 0, h), p(w, 0, h), p(w, d, h), p(0, d, h)].join(" ")}
      />
    </g>
  );
}
function Plant({ a, b }: { a: number; b: number }) {
  return (
    <g>
      <Box a={a - 10} b={b - 10} w={20} d={20} h={25} />
      <At a={a} b={b} z={25}>
        {[-62, -32, 0, 36, 65].map((v, i) => (
          <path
            key={v}
            fill={["#158277", "#579739", "#86bc4e", "#307f58", "#96bd44"][i]}
            transform={`rotate(${v})`}
            d="M0 0Q-15 -22 0 -39Q12 -22 0 0"
          />
        ))}
      </At>
    </g>
  );
}
function Work({ a, b, i }: { a: number; b: number; i: number }) {
  const x = a - 39,
    y = b - 48;
  return (
    <g>
      <Box a={x + 6} b={y} w={10} d={36} h={31} />
      <Box a={x + 69} b={y} w={10} d={36} h={31} />
      <Box a={x} b={y} w={85} d={38} z={31} h={5} left="#879fa9" top="#fff" />
      <Box
        a={x + 20}
        b={y + 5}
        w={34}
        d={4}
        h={25}
        z={36}
        left="#192d3d"
        top="#263440"
      />
      <Box a={x + 22} b={y + 9} w={30} d={1} h={18} z={40} left="#335675" />
      {[0, 1, 2].map((j) => (
        <Box
          key={j}
          a={x + 25}
          b={y + 10}
          w={8 + ((j + i) % 3) * 6}
          d={0.4}
          h={2}
          z={43 + j * 5}
          left={j === 2 ? "#c2ed58" : "#86dcec"}
        />
      ))}
      <Box a={x + 22} b={y + 20} w={32} d={10} h={2} z={36} top="#344758" />
      <Box
        a={x + 62}
        b={y + 12}
        w={9}
        d={8}
        h={10}
        z={36}
        top="#4c3c33"
        left="#b7d52e"
      />
      <Box
        a={a - 10}
        b={b - 7}
        w={24}
        d={23}
        h={18}
        left="#284452"
        right="#192b38"
        top="#364f61"
      />
    </g>
  );
}
export function Isometric() {
  return (
    <>
      <defs>
        <linearGradient id="room" x2="0" y2="1">
          <stop stopColor="#eff6f7" />
          <stop offset="1" stopColor="#b8d1d7" />
        </linearGradient>
        <linearGradient id="pane" x2=".3" y2="1">
          <stop stopColor="#54b3c2" />
          <stop offset="1" stopColor="#bae5ea" />
        </linearGradient>
      </defs>
      <rect width="1000" height="730" fill="url(#room)" />
      <Box a={10} b={8} w={500} d={500} h={15} z={-32} top="#a4b9be" />
      <Box
        a={0}
        b={0}
        w={500}
        d={500}
        h={16}
        z={-16}
        top="#f7f4ee"
        left="#8a9da6"
        right="#637f89"
      />
      {Array.from({ length: 10 }, (_, i) => (
        <g key={i}>
          <Box a={i * 50} b={0} w={50} d={8} h={108} left="#e4f2f4" />
          <Box
            a={i * 50 + 2}
            b={8}
            w={46}
            d={1}
            h={88}
            z={10}
            left="url(#pane)"
          />
          <Box b={i * 50} a={0} d={50} w={8} h={108} right="#d2dfe2" />
          <Box
            b={i * 50 + 2}
            a={8}
            d={46}
            w={1}
            h={88}
            z={10}
            right="url(#pane)"
          />
        </g>
      ))}
      <Box a={10} b={10} w={126} d={6} h={104} left="#193748" />
      <At a={21} b={19} z={54}>
        <text
          fill="#deff18"
          fontWeight="1000"
          fontStyle="italic"
          fontSize="25"
          transform="skewY(29)"
        >
          MOVVA
        </text>
      </At>
      {[
        [13, 17],
        [281, 16],
        [15, 280],
        [281, 278],
      ].map(([a, b], i) => (
        <Box
          key={i}
          a={a}
          b={b}
          w={201}
          d={201}
          h={1}
          top={["#35556b", "#527e87", "#386574", "#416074"][i]}
        />
      ))}
      {[
        [13, 217],
        [215, 13],
        [400, 218],
        [220, 404],
      ].map(([a, b], i) => (
        <g key={i} opacity=".74">
          <Box
            a={a}
            b={b}
            w={i % 2 ? 4 : 95}
            d={i % 2 ? 95 : 4}
            h={83}
            left="#81c9cf"
            right="#6babba"
          />
          <Box a={a} b={b} w={4} d={4} h={85} />
        </g>
      ))}
      <Box a={19} b={74} w={22} d={70} h={83} right="#39515f" />
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <Box a={19} b={74} w={25} d={70} z={i * 24 + 8} h={3} />
          {[0, 1, 2, 3, 4, 5].map((j) => (
            <Box
              key={j}
              a={30}
              b={78 + j * 10}
              w={13}
              d={7}
              z={i * 24 + 11}
              h={17}
              right={["#cae451", "#fba978", "#fdfcf7", "#9db9c8"][(i + j) % 4]}
            />
          ))}
        </g>
      ))}
      {stations.map(([a, b], i) => (
        <Work a={a} b={b} i={i} key={i} />
      ))}
      <Box a={185} b={185} w={130} d={130} h={3} top="#a5babe" />
      <Box
        a={214}
        b={214}
        w={72}
        d={72}
        h={29}
        left="#516671"
        right="#283f4b"
      />
      <Box a={184} b={184} w={132} d={132} h={8} z={29} top="#fff" />
      <Box a={203} b={203} w={94} d={94} h={3} z={37} top="#162f40" />
      {[
        [31, 232],
        [232, 31],
        [476, 231],
        [230, 476],
        [479, 466],
        [25, 455],
        [466, 23],
      ].map(([a, b], i) => (
        <Plant a={a} b={b} key={i} />
      ))}
    </>
  );
}
